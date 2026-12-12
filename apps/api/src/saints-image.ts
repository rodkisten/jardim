import { daySchema } from "./saints";
import { fetchBoundedBytes } from "./external";

const types = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export async function saintImage(
  url: URL,
  db: D1Database,
  bucket: R2Bucket,
  fetcher: typeof fetch = fetch,
) {
  const date = url.searchParams.get("date") ?? "";
  const index = Number(url.searchParams.get("index"));
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isInteger(index) ||
    index < 0 ||
    index > 30
  )
    return new Response(null, { status: 400 });
  try {
    const row = await db
      .prepare("SELECT payload FROM faith_saints WHERE day=?")
      .bind(date)
      .first<{ payload: string }>();
    if (!row) return new Response(null, { status: 404 });
    const artwork = daySchema.parse(JSON.parse(row.payload)).items[index]
      ?.artwork;
    if (!artwork) return new Response(null, { status: 404 });
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(artwork.url),
    );
    const key =
      "faith/commons/" +
      Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
    const headers = {
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    };
    const existing = await bucket.get(key);
    if (existing && types.includes(existing.httpMetadata?.contentType ?? ""))
      return new Response(existing.body, {
        headers: {
          ...headers,
          "Content-Type": existing.httpMetadata!.contentType!,
        },
      });
    const { bytes, response } = await fetchBoundedBytes(artwork.url, {
      fetcher,
      init: { redirect: "error" },
      maxBytes: 8 * 1024 * 1024,
      timeoutMs: 10000,
    });
    const type = response.headers.get("content-type")?.split(";")[0] ?? "";
    if (!types.includes(type)) return new Response(null, { status: 415 });
    await bucket.put(key, bytes, {
      httpMetadata: { contentType: type },
      customMetadata: {
        source: artwork.page,
        license: artwork.license,
      },
    });
    return new Response(new Uint8Array(bytes).buffer, {
      headers: { ...headers, "Content-Type": type },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
