import { isAnimatedPng, isAnimatedWebp } from "./image-animation";

type MediaEngineEnv = Env & {
  ORB_MEDIA?: R2Bucket;
  ORB_MEDIA_API?: Fetcher;
  ORB_MEDIA_TOKEN?: string;
  ORB_MEDIA_IMAGOR_ORIGIN?: string;
};

const rasterTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
type Preset =
  | "favicon"
  | "thumbnail"
  | "preview"
  | "cover"
  | "blur"
  | "ambient"
  | {
      width: number;
      height: number;
      quality: number;
      format: "webp" | "avif";
      fit: "contain";
    };

export async function renderOrbImage(
  env: MediaEngineEnv,
  object: R2ObjectBody,
  id: string,
  preset: Preset,
  seed = 0,
): Promise<Response | null> {
  if (
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 7 ||
    (seed !== 0 && preset !== "ambient")
  ) {
    await object.body.cancel();
    return null;
  }
  const { ORB_MEDIA, ORB_MEDIA_API, ORB_MEDIA_TOKEN } = env;
  const type = object.httpMetadata?.contentType ?? "";
  if (
    !ORB_MEDIA ||
    !ORB_MEDIA_API ||
    !ORB_MEDIA_TOKEN ||
    !rasterTypes.has(type) ||
    object.size > 24 * 1024 * 1024
  ) {
    await object.body.cancel();
    return null;
  }
  try {
    const key = "originals/tenants/jardim/" + id + "/" + object.etag;
    if (!(await ORB_MEDIA.head(key))) {
      let source: ReadableStream | ArrayBuffer = object.body;
      if (type !== "image/jpeg") {
        const bytes = await object.arrayBuffer();
        const view = new Uint8Array(bytes);
        if (type === "image/png" ? isAnimatedPng(view) : isAnimatedWebp(view))
          return null;
        source = bytes;
      }
      await ORB_MEDIA.put(key, source, {
        onlyIf: { etagDoesNotMatch: "*" },
        httpMetadata: { contentType: type },
      });
    } else {
      await object.body.cancel();
    }
    const variant = JSON.stringify(seed ? [preset, seed] : preset);
    const cacheControl =
      preset === "ambient" ? "private, max-age=300" : "private, no-store";
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(key + ":v2:" + variant),
    );
    const cacheKey =
      "derived/jardim/v2/" +
      Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("") +
      "." +
      (typeof preset === "string" ? "webp" : preset.format);
    const cached = await ORB_MEDIA.get(cacheKey);
    if (cached)
      return new Response(cached.body, {
        headers: {
          "Content-Type": cached.httpMetadata?.contentType ?? "image/webp",
          "Cache-Control": cacheControl,
          "X-Content-Type-Options": "nosniff",
          "X-Jardim-Media-Engine": "orb-cache",
        },
      });
    const result = await ORB_MEDIA_API.fetch(
      new Request("https://media.migos.club/v1/image/transform", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + ORB_MEDIA_TOKEN,
          "Content-Type": "application/json",
          Accept: "application/vnd.orb.image",
        },
        body: JSON.stringify(
          typeof preset === "string"
            ? { key, preset, ...(seed ? { seed } : {}) }
            : { key, transform: preset },
        ),
        redirect: "manual",
        signal: AbortSignal.timeout(35000),
      }),
    );
    if (!result.ok) {
      await result.body?.cancel();
      return null;
    }
    const expectedType =
      "image/" + (typeof preset === "string" ? "webp" : preset.format);
    if (result.headers.get("Content-Type")?.split(";")[0] === expectedType) {
      const cache = result.headers.get("X-Orb-Media-Cache");
      const bytes = await result.arrayBuffer();
      if (!bytes.byteLength || bytes.byteLength > 8 * 1024 * 1024) return null;
      await ORB_MEDIA.put(cacheKey, bytes, {
        httpMetadata: { contentType: expectedType },
      });
      return new Response(bytes, {
        headers: {
          "Content-Type": expectedType,
          "Cache-Control": cacheControl,
          "X-Content-Type-Options": "nosniff",
          "X-Jardim-Media-Engine": cache === "HIT" ? "orb-cache" : "orb",
          ...(cache ? { "X-Orb-Media-Cache": cache } : {}),
        },
      });
    }
    const payload = (await result.json()) as { url?: string; expires?: number };
    const target = new URL(payload.url ?? "");
    const format = typeof preset === "string" ? "webp" : preset.format;
    const stored =
      target.origin === "https://media-storage.migos.club" &&
      /^\/v1\/media\/derived\/jardim\/v1\/[a-f0-9]{64}\.(webp|avif)$/.test(
        target.pathname,
      ) &&
      target.pathname.endsWith("." + format);
    const now = Math.floor(Date.now() / 1000);
    const signed =
      !!env.ORB_MEDIA_IMAGOR_ORIGIN &&
      target.origin === env.ORB_MEDIA_IMAGOR_ORIGIN &&
      /^\/[A-Za-z0-9_-]{43}=\/(?:fit-in\/)?\d+x\d+\/filters:[^/]+\/b64:[A-Za-z0-9_-]+$/.test(
        target.pathname,
      ) &&
      !target.search &&
      Number.isSafeInteger(payload.expires) &&
      payload.expires! >= now &&
      payload.expires! <= now + 60;
    if (
      (!stored && !signed) ||
      target.protocol !== "https:" ||
      target.username ||
      target.password ||
      target.hash
    )
      return null;
    const image = await fetch(target, {
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    if (
      !image.ok ||
      image.headers.get("Content-Type")?.split(";")[0] !== "image/" + format
    ) {
      await image.body?.cancel();
      return null;
    }
    const bytes = await image.arrayBuffer();
    if (bytes.byteLength > 8 * 1024 * 1024 || !bytes.byteLength) return null;
    await ORB_MEDIA.put(cacheKey, bytes, {
      httpMetadata: { contentType: "image/" + format },
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": "image/" + format,
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
        "X-Jardim-Media-Engine": "orb",
      },
    });
  } catch {
    console.warn("orb.media.render_failed");
    return null;
  }
}
