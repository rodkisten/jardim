type Target = {
  kind: "commit" | "pull" | "repository";
  owner: string;
  repo: string;
  id?: string;
};

type Revision = {
  repository: string;
  sha: string;
};

type ChangedFile = {
  filename: string;
  previous_filename?: string;
  status?: string;
};

type GitHubPayload = {
  sha?: string;
  parents?: { sha: string }[];
  files?: ChangedFile[];
  base?: {
    sha: string;
    repo?: { full_name: string };
  };
  head?: {
    sha: string;
    repo?: { full_name: string };
  };
  merge_base_commit?: { sha: string };
};

const MAX_BYTES = 512 * 1024;

const privateHeaders = {
  "Cache-Control": "private, no-store",
};

function reply(data: object, status = 200) {
  return Response.json(data, {
    status,
    headers: privateHeaders,
  });
}

function validSha(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{40}$/i.test(value);
}

function validRepository(value: string) {
  return /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9_.-]{1,100}$/.test(value);
}

function repositoryEndpoint(repository: string) {
  return `https://api.github.com/repos/${repository
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

async function githubRequest(endpoint: string, headers: Headers) {
  return fetch(endpoint, {
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(8000),
  });
}

function upstreamError(response: Response) {
  const rateLimited =
    response.status === 429 ||
    (response.status === 403 &&
      response.headers.get("x-ratelimit-remaining") === "0");

  return reply(
    { error: "Não foi possível consultar a revisão no GitHub." },
    rateLimited
      ? 429
      : [401, 403, 404].includes(response.status)
        ? response.status
        : 502,
  );
}

async function resolveRevision(
  target: Target,
  endpoint: string,
  metadata: GitHubPayload,
  side: "before" | "after",
  headers: Headers,
): Promise<Revision | null> {
  const repository = `${target.owner}/${target.repo}`;

  if (target.kind === "commit") {
    const sha = side === "before" ? metadata.parents?.[0]?.sha : metadata.sha;

    return validSha(sha) ? { repository, sha } : null;
  }

  const head = metadata.head;
  const base = metadata.base;

  if (!head || !base || !validSha(head.sha) || !validSha(base.sha)) {
    return null;
  }

  if (side === "after") {
    const headRepository = head.repo?.full_name;

    if (!headRepository || !validRepository(headRepository)) {
      return null;
    }

    return {
      repository: headRepository,
      sha: head.sha,
    };
  }

  const comparison = await githubRequest(
    `${endpoint}/compare/${base.sha}...${head.sha}`,
    headers,
  );

  if (!comparison.ok) {
    await comparison.body?.cancel().catch(() => {});
    return null;
  }

  const result = (await comparison.json()) as GitHubPayload;

  const sha = result.merge_base_commit?.sha;

  return validSha(sha) ? { repository, sha } : null;
}

function decodeContent(encoded: string) {
  const bytes = Uint8Array.from(atob(encoded.replace(/\s/g, "")), (character) =>
    character.charCodeAt(0),
  );

  if (bytes.length > MAX_BYTES || bytes.includes(0)) {
    return null;
  }

  try {
    return new TextDecoder("utf-8", {
      fatal: true,
    }).decode(bytes);
  } catch {
    return null;
  }
}

export async function githubFileContent(
  target: Target,
  endpoint: string,
  url: URL,
  headers: Headers,
): Promise<Response> {
  const filename = url.searchParams.get("filename");
  const side = url.searchParams.get("side");
  const page = Number(url.searchParams.get("page") ?? "1");

  if (
    target.kind === "repository" ||
    !filename ||
    filename.length > 1024 ||
    (side !== "before" && side !== "after") ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100
  ) {
    return reply({ error: "Consulta inválida." }, 400);
  }

  const repository = `${target.owner}/${target.repo}`;
  const repositoryBase = repositoryEndpoint(repository);

  const metadataResponse = await githubRequest(
    target.kind === "commit"
      ? `${endpoint}?per_page=30&page=${page}`
      : endpoint,
    headers,
  );

  if (!metadataResponse.ok) {
    await metadataResponse.body?.cancel().catch(() => {});
    return upstreamError(metadataResponse);
  }

  const metadata = (await metadataResponse.json()) as GitHubPayload;

  let files = metadata.files ?? [];

  if (target.kind === "pull") {
    const filesResponse = await githubRequest(
      `${endpoint}/files?per_page=30&page=${page}`,
      headers,
    );

    if (!filesResponse.ok) {
      await filesResponse.body?.cancel().catch(() => {});
      return upstreamError(filesResponse);
    }

    files = (await filesResponse.json()) as ChangedFile[];
  }

  const file = files.find((entry) => entry.filename === filename);

  if (!file) {
    return reply({ error: "Arquivo não pertence à página solicitada." }, 404);
  }

  if (
    (side === "before" && file.status === "added") ||
    (side === "after" && file.status === "removed")
  ) {
    return reply({ status: "absent" });
  }

  const revision = await resolveRevision(
    target,
    repositoryBase,
    metadata,
    side,
    headers,
  );

  if (!revision) {
    return reply({ status: "revision_unavailable" });
  }

  const path =
    side === "before"
      ? (file.previous_filename ?? file.filename)
      : file.filename;

  const encodedPath = path.split("/").map(encodeURIComponent).join("/");

  const contentResponse = await githubRequest(
    `${repositoryEndpoint(revision.repository)}/contents/${encodedPath}?ref=${revision.sha}`,
    headers,
  );

  if (!contentResponse.ok) {
    await contentResponse.body?.cancel().catch(() => {});
    return upstreamError(contentResponse);
  }

  const payload = (await contentResponse.json()) as {
    type?: string;
    size?: number;
    encoding?: string;
    content?: string;
  };

  if (
    payload.type !== "file" ||
    payload.encoding !== "base64" ||
    typeof payload.content !== "string" ||
    typeof payload.size !== "number" ||
    payload.size > MAX_BYTES ||
    payload.content.length > MAX_BYTES * 2
  ) {
    return reply({ status: "unsupported" });
  }

  const contents = decodeContent(payload.content);

  if (contents === null) {
    return reply({ status: "unsupported" });
  }

  return reply({
    status: "ok",
    filename: path,
    sha: revision.sha,
    contents,
    size: payload.size,
  });
}
