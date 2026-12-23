import { githubFileContent } from "./github-file-content";

type GitHubEnv = Env & { GITHUB_TOKEN?: string };

type Target = {
  kind: "commit" | "pull" | "repository";
  owner: string;
  repo: string;
  id?: string;
};

export function parseGitHubTarget(raw: string): Target | null {
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      url.hostname !== "github.com" ||
      url.port ||
      url.username ||
      url.password
    )
      return null;
    const parts = url.pathname.split("/").filter(Boolean);
    const [owner, repo, section, id] = parts;
    if (
      !owner ||
      !repo ||
      !/^[A-Za-z0-9-]{1,39}$/.test(owner) ||
      !/^[A-Za-z0-9_.-]{1,100}$/.test(repo)
    )
      return null;
    if (parts.length === 2) return { kind: "repository", owner, repo };
    if (
      parts.length === 4 &&
      section === "commit" &&
      id &&
      /^[a-f0-9]{7,40}$/i.test(id)
    )
      return { kind: "commit", owner, repo, id };
    if (
      parts.length === 4 &&
      section === "pull" &&
      id &&
      /^[1-9][0-9]{0,9}$/.test(id)
    )
      return { kind: "pull", owner, repo, id };
    return null;
  } catch {
    return null;
  }
}

export async function githubPreview(
  env: GitHubEnv,
  url: URL,
): Promise<Response> {
  const target = parseGitHubTarget(url.searchParams.get("url") ?? "");
  const kind = url.searchParams.get("kind");
  if (!target || kind !== target.kind)
    return Response.json(
      { error: "Link do GitHub inválido." },
      { status: 400 },
    );
  const base = `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}`;
  const endpoint =
    target.kind === "commit"
      ? `${base}/commits/${target.id}`
      : target.kind === "pull"
        ? `${base}/pulls/${target.id}`
        : base;
  const mode = url.searchParams.get("mode") ?? "legacy";
  const page = Number(url.searchParams.get("page") ?? "1");
  const filename = url.searchParams.get("filename");

  if (
    !["legacy", "summary", "files", "patch", "content"].includes(mode) ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100 ||
    (mode === "patch" && (!filename || filename.length > 1024)) ||
    (target.kind === "repository" && (mode === "files" || mode === "patch"))
  ) {
    return Response.json({ error: "Consulta inválida." }, { status: 400 });
  }

  let stage = "headers";
  try {
    const headers = new Headers({
      Accept: "application/vnd.github+json",
      "User-Agent": "Jardim-GitHub-Preview",
      "X-GitHub-Api-Version": "2022-11-28",
    });
    if (env.GITHUB_TOKEN)
      headers.set("Authorization", `Bearer ${env.GITHUB_TOKEN}`);
    if (mode === "content") {
      return await githubFileContent(target, endpoint, url, headers);
    }

    if (mode === "files" || mode === "patch") {
      const filesEndpoint =
        target.kind === "pull" ? `${endpoint}/files` : endpoint;

      const result = await fetch(`${filesEndpoint}?per_page=30&page=${page}`, {
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
      });

      if (!result.ok) {
        await result.body?.cancel().catch(() => {});
        const status =
          result.status === 429 ||
          (result.status === 403 &&
            result.headers.get("x-ratelimit-remaining") === "0")
            ? 429
            : result.status === 404
              ? 404
              : 502;

        return Response.json(
          { error: "Falha ao carregar arquivos." },
          {
            status,
            headers: {
              "Cache-Control": "private, no-store",
              "Retry-After": result.headers.get("Retry-After") ?? "120",
            },
          },
        );
      }

      const body = (await result.json()) as Record<string, any>;
      const raw = target.kind === "pull" ? body : body.files;
      const entries = Array.isArray(raw) ? raw : [];

      if (mode === "patch") {
        const file = entries.find((entry) => entry.filename === filename);

        if (!file) {
          return Response.json(
            { error: "Arquivo não encontrado nesta página." },
            { status: 404 },
          );
        }

        const patch = typeof file.patch === "string" ? file.patch : null;

        const limit = 240000;

        if (patch && patch.length > limit) {
          return Response.json(
            { patch: null, truncated: true },
            { headers: { "Cache-Control": "private, no-store" } },
          );
        }

        return Response.json(
          { patch, truncated: false },
          { headers: { "Cache-Control": "private, no-store" } },
        );
      }

      const files = entries.map((file) => ({
        filename: String(file.filename ?? ""),
        additions: Number(file.additions) || 0,
        deletions: Number(file.deletions) || 0,
        patch: null,
        page,
      }));

      return Response.json(
        {
          files,
          page,
          hasMore:
            page < 100 && /rel="next"/.test(result.headers.get("Link") ?? ""),
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    stage = "fetch";
    const response = await fetch(endpoint, {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel().catch(() => {});
      console.warn("github.preview.redirect_blocked", { kind: target.kind });
      return Response.json(
        { error: "Redirecionamento externo bloqueado." },
        { status: 502, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      console.warn("github.preview.upstream", {
        kind: target.kind,
        status: response.status,
      });
      const status =
        response.status === 429 ||
        (response.status === 403 &&
          response.headers.get("x-ratelimit-remaining") === "0")
          ? 429
          : [401, 403, 404].includes(response.status)
            ? response.status
            : 502;
      return Response.json(
        { error: "Não foi possível consultar o GitHub." },
        { status, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    stage = "decode";
    const payload = (await response.json()) as Record<string, any>;
    stage = "normalize";
    let rawFiles: unknown = payload.files;
    if (target.kind === "pull" && mode === "legacy") {
      try {
        const result = await fetch(`${endpoint}/files?per_page=30`, {
          headers,
          redirect: "manual",
          signal: AbortSignal.timeout(8000),
        });
        if (result.status >= 300 && result.status < 400) {
          await result.body?.cancel();
          rawFiles = [];
        } else if (result.ok) rawFiles = await result.json();
        else await result.body?.cancel();
      } catch {
        rawFiles = [];
      }
    }
    if (mode === "summary") rawFiles = [];
    const files = Array.isArray(rawFiles)
      ? rawFiles.slice(0, 30).map((file: any) => ({
          filename: String(file.filename ?? "").slice(0, 300),
          additions: Number(file.additions) || 0,
          deletions: Number(file.deletions) || 0,
          patch:
            typeof file.patch === "string" ? file.patch.slice(0, 12000) : null,
        }))
      : [];
    const sha = target.kind === "commit" ? payload.sha : payload.head?.sha;
    let checks: { name: string; status: string; conclusion: string | null }[] =
      [];
    if (typeof sha === "string" && /^[a-f0-9]{40}$/i.test(sha)) {
      try {
        const result = await fetch(
          `${base}/commits/${sha}/check-runs?per_page=30`,
          {
            headers,
            redirect: "manual",
            signal: AbortSignal.timeout(5000),
          },
        );
        if (result.status >= 300 && result.status < 400) {
          await result.body?.cancel();
        } else if (result.ok) {
          const body = (await result.json()) as { check_runs?: typeof checks };
          checks = (body.check_runs ?? []).slice(0, 30).map((check) => ({
            name: String(check.name).slice(0, 200),
            status: String(check.status),
            conclusion: check.conclusion ?? null,
          }));
        } else await result.body?.cancel();
      } catch {
        // Preview remains available when checks cannot be loaded.
      }
    }
    const data =
      target.kind === "commit"
        ? {
            title: String(payload.commit?.message ?? "")
              .split("\n")[0]
              .slice(0, 300),
            description: String(payload.commit?.message ?? "").slice(0, 4000),
            author: String(payload.commit?.author?.name ?? "").slice(0, 200),
            date: payload.commit?.author?.date ?? null,
            sha: payload.sha,
            additions: payload.stats?.additions ?? null,
            deletions: payload.stats?.deletions ?? null,
            changedFiles: mode === "summary" ? undefined : files.length,
            files,
          }
        : target.kind === "pull"
          ? {
              title: String(payload.title ?? "").slice(0, 300),
              description: String(payload.body ?? "").slice(0, 4000),
              author: String(payload.user?.login ?? "").slice(0, 100),
              date: payload.updated_at ?? null,
              state: payload.merged ? "merged" : payload.state,
              draft: payload.draft === true,
              head: String(payload.head?.ref ?? "").slice(0, 200),
              base: String(payload.base?.ref ?? "").slice(0, 200),
              additions: payload.additions ?? null,
              deletions: payload.deletions ?? null,
              changedFiles: payload.changed_files ?? null,
              files,
            }
          : {
              title: String(payload.full_name ?? "").slice(0, 200),
              description: String(payload.description ?? "").slice(0, 1000),
              branch: String(payload.default_branch ?? "").slice(0, 200),
              private: payload.private === true,
              date: payload.updated_at ?? null,
            };
    return Response.json(
      { kind: target.kind, data: { ...data, checks } },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const timeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    const category = timeout
      ? "timeout"
      : stage === "fetch"
        ? "network"
        : "invalid_response";
    console.warn("github.preview.failure", {
      kind: target.kind,
      stage,
      category,
    });
    return Response.json(
      { error: "GitHub temporariamente indisponível.", category },
      {
        status: timeout ? 504 : 502,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }
}
