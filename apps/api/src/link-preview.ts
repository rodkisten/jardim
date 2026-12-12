// Bloqueia apenas literais de IP privado/local óbvios como primeira barreira
function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.$/, "");
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower.startsWith("[") ||
    !lower.includes(".")
  ) {
    return true;
  }

  // Checagem básica para IPv4 literal (127.x, 10.x, 192.168.x, 169.254.x, 172.16-31.x)
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4) {
    const [, a, b] = ipv4.map(Number);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return true;
    }
  }

  return false;
}

export function normalizeUrl(rawValue: string, base?: string): URL | null {
  try {
    const trimmed = rawValue.trim();
    if (!trimmed) return null;

    const withProtocol =
      !base && !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
        ? `https://${trimmed}`
        : trimmed;

    const url = base ? new URL(withProtocol, base) : new URL(withProtocol);

    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      url.username ||
      url.password ||
      (url.port && url.port !== "80" && url.port !== "443") ||
      url.href.length > 2048 ||
      isBlockedHost(url.hostname)
    ) {
      return null;
    }

    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

export async function fetchPreviewResource(
  target: URL,
  fetcher: typeof fetch,
  init: RequestInit,
) {
  let current = normalizeUrl(target.href);
  const visited = new Set<string>();
  for (let hop = 0; current && hop <= 3; hop++) {
    if (visited.has(current.href)) break;
    visited.add(current.href);
    const response = await fetcher(current.href, {
      ...init,
      redirect: "manual",
    });
    if (![301, 302, 303, 307, 308].includes(response.status))
      return { response, finalUrl: current };
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location) break;
    const next = normalizeUrl(location, current.href);
    if (!next || (current.protocol === "https:" && next.protocol !== "https:"))
      break;
    current = next;
  }
  throw new Error("Redirect inválido ou limite excedido");
}

// Parse nativo via HTMLRewriter (muito mais rápido e preciso que Regex no Workers)
async function extractMetadataWithRewriter(response: Response) {
  const meta: Record<string, string> = {};
  let titleText = "";
  let inTitle = false;

  const rewriter = new HTMLRewriter()
    .on("meta", {
      element(el) {
        const key = (
          el.getAttribute("property") ??
          el.getAttribute("name") ??
          el.getAttribute("itemprop")
        )?.toLowerCase();
        const content = el.getAttribute("content")?.trim();

        if (key && content && !meta[key]) {
          meta[key] = content;
        }
      },
    })
    .on("link[rel]", {
      element(el) {
        const rel = el.getAttribute("rel")?.toLowerCase().split(/\s+/) ?? [];
        const href = el.getAttribute("href");
        if (href && rel.includes("icon") && !meta["link:icon"])
          meta["link:icon"] = href;
        if (href && rel.includes("apple-touch-icon") && !meta["link:apple"])
          meta["link:apple"] = href;
      },
    })
    .on("title", {
      element() {
        inTitle = true;
      },
      text(chunk) {
        if (inTitle) titleText += chunk.text;
        if (chunk.lastInTextNode) inTitle = false;
      },
    });

  // Consome o stream para disparar os handlers do HTMLRewriter
  const reader = rewriter.transform(response).body?.getReader();
  if (reader) {
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 2 * 1024 * 1024) {
          await reader.cancel();
          break;
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  return resolveMetadata(meta, titleText);
}

/** Resolve page metadata without downloading any media assets. */
export async function resolvePageMetadata(
  rawUrl: string,
  fetcher: typeof fetch = fetch,
) {
  const target = normalizeUrl(rawUrl);
  if (!target) return null;
  const { response, finalUrl } = await fetchPreviewResource(target, fetcher, {
    signal: AbortSignal.timeout(7000),
    headers: { Accept: "text/html,application/xhtml+xml" },
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("text/html")
  ) {
    await response.body?.cancel();
    return null;
  }
  const metadata = await extractMetadataWithRewriter(response);
  return {
    title: metadata.title,
    description: metadata.description,
    image: normalizeUrl(metadata.image, finalUrl.href)?.href,
    icon: normalizeUrl(
      metadata.icon || metadata.favicon || "/favicon.ico",
      finalUrl.href,
    )?.href,
    url: finalUrl.href,
  };
}

export function decodeMetadata(value: string): string {
  const names: Record<string, string> = {
    amp: "&",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
    nbsp: " ",
    rsquo: "’",
    lsquo: "‘",
    rdquo: "”",
    ldquo: "“",
    hellip: "…",
    ndash: "–",
    mdash: "—",
    copy: "©",
  };
  return value.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (original: string, entity: string) => {
      if (!entity.startsWith("#"))
        return names[entity.toLowerCase()] ?? original;
      const hex = entity[1]?.toLowerCase() === "x";
      const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code)
        : original;
    },
  );
}

export function resolveMetadata(meta: Record<string, string>, titleText = "") {
  const candidates = [meta["og:title"], meta["twitter:title"], titleText]
    .map((value) =>
      decodeMetadata(value ?? "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean);
  const title = (
    candidates.find((value) => !/(?:…|\.{3})\s*$/u.test(value)) ??
    candidates[0] ??
    ""
  ).slice(0, 4096);

  const description = decodeMetadata(
    meta["og:description"] ||
      meta["twitter:description"] ||
      meta.description ||
      "",
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);

  const image = decodeMetadata(
    meta["og:image:secure_url"] ??
      meta["og:image"] ??
      meta["og:image:url"] ??
      meta["twitter:image:src"] ??
      meta["twitter:image"] ??
      meta.image ??
      "",
  )
    .trim()
    .slice(0, 2048);

  const width = Number(meta["og:image:width"]);
  const height = Number(meta["og:image:height"]);
  const icon =
    meta["og:logo"] ??
    meta["og:icon"] ??
    (width > 0 && width === height && width <= 512 ? image : "");
  return {
    title,
    description,
    image,
    icon,
    favicon: meta["link:icon"] ?? meta["link:apple"] ?? "",
  };
}

function youtubeThumbnail(target: URL): string | undefined {
  const host = target.hostname.replace(/^www\./, "");
  const id =
    host === "youtu.be"
      ? target.pathname.split("/")[1]
      : host === "youtube.com" || host === "m.youtube.com"
        ? (target.searchParams.get("v") ??
          /^\/(?:shorts|embed|live)\/([^/]+)/.exec(target.pathname)?.[1])
        : undefined;
  return id && /^[\w-]{11}$/.test(id)
    ? "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg"
    : undefined;
}

const OEMBED_ENDPOINTS: Record<string, string> = {
  "www.youtube.com": "https://www.youtube.com/oembed",
  "youtube.com": "https://www.youtube.com/oembed",
  "m.youtube.com": "https://www.youtube.com/oembed",
  "youtu.be": "https://www.youtube.com/oembed",
  "open.spotify.com": "https://open.spotify.com/oembed",
  "twitter.com": "https://publish.twitter.com/oembed",
  "x.com": "https://publish.twitter.com/oembed",
  "vimeo.com": "https://vimeo.com/api/oembed.json",
};

export async function linkPreview(url: URL, fetcher = fetch, preview = false) {
  const target = normalizeUrl(url.searchParams.get("url") ?? "");
  // Cache only public, query-free GitHub repository URLs; never cache arbitrary private links.
  const eligible =
    !preview &&
    fetcher === fetch &&
    target?.protocol === "https:" &&
    target.hostname === "github.com" &&
    !target.search &&
    /^\/[\w.-]+\/[\w.-]+\/?$/.test(target.pathname);
  const cache =
    eligible && typeof caches !== "undefined"
      ? (caches as CacheStorage & { default?: Cache }).default
      : undefined;
  const key = new Request(
    new URL(
      "/__preview-cache/v2?url=" + encodeURIComponent(target?.href ?? ""),
      url.origin,
    ),
  );
  if (cache) {
    const hit = await cache.match(key).catch(() => undefined);
    if (hit) return hit;
  }
  const response = await uncachedLinkPreview(url, fetcher, preview);
  if (cache && response.ok) {
    const stored = new Response(response.clone().body, response);
    stored.headers.set("Cache-Control", "public, max-age=3600");
    await cache.put(key, stored).catch(() => undefined);
  }
  return response;
}

export async function linkThumbnail(url: URL) {
  const response = await linkPreview(url);
  if (!response.ok) return new Response(null, { status: response.status });
  const data = (await response.json()) as { image?: string };
  const match =
    /^data:(image\/(?:jpeg|png|webp|avif|gif));base64,([A-Za-z0-9+/=]+)$/.exec(
      data.image ?? "",
    );
  if (!match) {
    console.info("preview.thumbnail", { reason: "missing_image" });
    return new Response(null, { status: 404 });
  }
  const bytes = Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0));
  console.info("preview.thumbnail", { bytes: bytes.length, type: match[1] });
  return new Response(bytes, { headers: { "Content-Type": match[1] } });
}

async function uncachedLinkPreview(
  url: URL,
  fetcher: typeof fetch,
  preview: boolean,
) {
  const target = normalizeUrl(url.searchParams.get("url") ?? "");

  if (!target) {
    return Response.json(
      { error: "URL inválida ou não permitida" },
      { status: 400 },
    );
  }

  if (preview && (target.search || target.pathname !== "/")) {
    return Response.json(
      { error: "Preview limitado a páginas iniciais" },
      { status: 400 },
    );
  }

  try {
    // 1. Tenta oEmbed primeiro para mídias ricas
    const endpoint = OEMBED_ENDPOINTS[target.hostname];
    if (endpoint && !preview) {
      const oembedUrl = new URL(endpoint);
      oembedUrl.searchParams.set("url", target.href);
      oembedUrl.searchParams.set("format", "json");

      const res = await fetcher(oembedUrl.href, {
        redirect: "manual",
        signal: AbortSignal.timeout(6000),
        headers: { Accept: "application/json" },
      });

      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        const title =
          typeof data.title === "string"
            ? data.title
            : typeof data.author_name === "string"
              ? `Publicação de ${data.author_name}`
              : "";

        if (title) {
          let description =
            typeof data.author_name === "string"
              ? data.author_name.slice(0, 500)
              : "";
          if (
            target.hostname === "open.spotify.com" &&
            /^\/track\/[A-Za-z0-9]{22}\/?$/.test(target.pathname)
          ) {
            try {
              const page = await fetchPreviewResource(target, fetcher, {
                signal: AbortSignal.timeout(5000),
                headers: {
                  Accept: "text/html",
                  "User-Agent": "Mozilla/5.0 (compatible; Discordbot/2.0)",
                },
              });
              if (
                page.response.ok &&
                page.response.headers.get("content-type")?.includes("text/html")
              ) {
                const metadata = await extractMetadataWithRewriter(
                  page.response,
                );
                description = metadata.description || description;
              } else await page.response.body?.cancel();
            } catch {
              // Preserve the successful oEmbed response when HTML is unavailable.
            }
          }
          return Response.json({
            title: decodeMetadata(title).slice(0, 4096),
            description,
            host: target.hostname,
            image: await loadImage(
              youtubeThumbnail(target) ??
                (typeof data.thumbnail_url === "string"
                  ? data.thumbnail_url
                  : ""),
              target.href,
              fetcher,
            ),
          });
        }
      }
    }

    const thumbnail = !preview && youtubeThumbnail(target);
    if (thumbnail) {
      const image = await loadImage(thumbnail, target.href, fetcher);
      if (image)
        return Response.json({
          title: target.hostname,
          description: "",
          host: target.hostname,
          image,
        });
    }

    // 2. Busca o HTML seguindo redirecionamentos na borda
    const { response, finalUrl } = await fetchPreviewResource(target, fetcher, {
      signal: AbortSignal.timeout(7000),
      headers: {
        Accept: "text/html,application/xhtml+xml",
        // User-Agent de bot social ajuda sites (como X, Instagram, blogs) a liberarem as meta tags OG
        "User-Agent":
          "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
      },
    });

    // response.url contém a URL final após redirecionamentos (importante para resolver caminhos relativos)
    const contentType =
      response.headers.get("content-type")?.toLowerCase() ?? "";

    // Se o usuário colou direto o link de uma imagem
    if (contentType.startsWith("image/") && !preview) {
      return Response.json({
        title: finalUrl.pathname.split("/").pop() || finalUrl.hostname,
        description: "",
        host: finalUrl.hostname,
        image: await loadImage(finalUrl.href, finalUrl.href, fetcher),
      });
    }

    if (!response.ok || !contentType.includes("text/html") || !response.body) {
      return Response.json({ error: "Preview indisponível" }, { status: 422 });
    }

    const metadata = await extractMetadataWithRewriter(response);
    const image = preview
      ? undefined
      : await loadImage(metadata.image, finalUrl.href, fetcher);
    const icon = await resolveSiteIcon(metadata, finalUrl, fetcher);

    return Response.json({
      title: metadata.title || finalUrl.hostname,
      description: metadata.description,
      host: finalUrl.hostname,
      image,
      icon,
    });
  } catch {
    return Response.json({ error: "Preview indisponível" }, { status: 422 });
  }
}

async function resolveSiteIcon(
  metadata: { icon: string; favicon: string },
  url: URL,
  fetcher: typeof fetch,
) {
  for (const candidate of new Set([
    metadata.icon,
    metadata.favicon,
    "/favicon.ico",
  ])) {
    if (!candidate) continue;
    const icon = await loadImage(candidate, url.href, fetcher, true);
    if (icon) return icon;
  }
  return undefined;
}

export async function loadImage(
  value: string,
  base: string,
  fetcher: typeof fetch,
  icon = false,
): Promise<string | undefined> {
  if (!value) {
    console.info("preview.image", {
      reason: "missing_metadata",
      host: new URL(base).hostname,
    });
    return undefined;
  }
  const report = (reason: string, details: Record<string, unknown> = {}) =>
    console.info("preview.image", {
      reason,
      host: new URL(base).hostname,
      ...details,
    });
  try {
    const imgUrl = normalizeUrl(value, base);
    if (!imgUrl) {
      report("invalid_image_url");
      return undefined;
    }

    const { response } = await fetchPreviewResource(imgUrl, fetcher, {
      signal: AbortSignal.timeout(5000),
      headers: {
        Accept:
          "image/avif,image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8",
        "User-Agent":
          "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
      },
    });

    const type =
      response.headers
        .get("content-type")
        ?.split(";")[0]
        ?.trim()
        .toLowerCase() ?? "";
    const allowedTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/avif",
      "image/gif",
    ];

    if (icon)
      allowedTypes.push(
        "image/svg+xml",
        "image/x-icon",
        "image/vnd.microsoft.icon",
      );
    if (!response.ok || !allowedTypes.includes(type) || !response.body) {
      report("upstream_rejected", {
        status: response.status,
        type,
        imageHost: imgUrl.hostname,
      });
      return undefined;
    }

    // Limite de 1 MB para evitar estourar memória do Worker (128MB total)
    const contentLength = Number(response.headers.get("content-length") ?? 0);
    if (contentLength > 1024 * 1024) {
      report("content_length_limit", { bytes: contentLength });
      await response.body.cancel();
      return undefined;
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 1024 * 1024) {
          report("stream_size_limit", { bytes: size });
          await reader.cancel();
          return undefined;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }

    const normalizedType = type === "image/jpg" ? "image/jpeg" : type;
    report("success", { bytes: size, type: normalizedType });
    return `data:${normalizedType};base64,${btoa(binary)}`;
  } catch (error) {
    report("fetch_failed", {
      errorType: error instanceof Error ? error.name : "unknown",
    });
    return undefined;
  }
}
