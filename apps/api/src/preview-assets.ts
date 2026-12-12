import { renderOrbImage } from "./orb-media";
const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);
const maxBytes = 2 * 1024 * 1024;
const prefix = "preview-assets/v1/";

/** Store validated raster bytes by content digest, never by a private browsing URL. */
export async function storePreviewAsset(
  env: Env,
  bytes: Uint8Array,
  type: string,
) {
  if (!allowedTypes.has(type) || !bytes.length || bytes.length > maxBytes)
    return null;
  const buffer = new Uint8Array(bytes).buffer;
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const id = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  await env.MEDIA.put(prefix + id, buffer, {
    onlyIf: { etagDoesNotMatch: "*" },
    httpMetadata: { contentType: type },
  });
  return "/v2/preview-assets/" + id;
}

/** Only called after session authentication in the main router. */
export async function readPreviewAsset(request: Request, env: Env, id: string) {
  if (!/^[a-f0-9]{64}$/.test(id)) return new Response(null, { status: 404 });
  const params = new URL(request.url).searchParams;
  const rawSeed = params.get("seed");
  if (
    rawSeed !== null &&
    (params.get("preset") !== "ambient" || !/^[0-7]$/.test(rawSeed))
  ) {
    return new Response(null, { status: 400 });
  }
  if (request.method === "GET" && !request.headers.has("Range")) {
    const source = await env.MEDIA.get(prefix + id);
    if (source) {
      const requested = new URL(request.url).searchParams.get("preset");
      const preset =
        requested === "favicon" ||
        requested === "thumbnail" ||
        requested === "cover" ||
        requested === "blur" ||
        requested === "ambient"
          ? requested
          : "preview";
      const rendered = await renderOrbImage(
        env,
        source,
        "preview/" + id,
        preset,
        Number(rawSeed ?? 0),
      );
      if (rendered) return rendered;
      if (preset === "blur" || preset === "ambient")
        return new Response(null, { status: 503 });
    }
  }
  const object =
    request.method === "HEAD"
      ? await env.MEDIA.head(prefix + id)
      : await env.MEDIA.get(prefix + id);
  const type = object?.httpMetadata?.contentType ?? "";
  if (!object || !allowedTypes.has(type))
    return new Response(null, { status: 404 });
  const headers = {
    "Content-Type": type,
    "Content-Length": String(object.size),
    "X-Content-Type-Options": "nosniff",
    ETag: object.httpEtag,
  };
  if (request.headers.get("If-None-Match") === object.httpEtag)
    return new Response(null, {
      status: 304,
      headers: { ETag: object.httpEtag },
    });
  return new Response("body" in object ? (object as R2ObjectBody).body : null, {
    headers,
  });
}

/** Persist the actual link-preview response, including query-based media URLs. */
export async function persistLinkPreview(env: Env, response: Response) {
  if (!response.ok) return response;
  const data = (await response.json()) as Record<string, unknown>;
  for (const field of ["image", "icon"] as const) {
    const value = data[field];
    if (typeof value !== "string") continue;
    const match =
      /^data:(image\/(?:jpeg|png|webp|avif|gif));base64,([A-Za-z0-9+/=]+)$/.exec(
        value,
      );
    if (!match) continue;
    try {
      const bytes = Uint8Array.from(atob(match[2]!), (char) =>
        char.charCodeAt(0),
      );
      const asset = await storePreviewAsset(env, bytes, match[1]!);
      if (asset) {
        data[field + "Asset"] = asset;
        delete data[field];
      }
    } catch {
      // Preserve legacy response if storage is temporarily unavailable.
    }
  }
  return Response.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
