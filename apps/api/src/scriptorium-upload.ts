/** Store a bounded PDF in the private media bucket, without exposing a public URL. */
export async function uploadOriginal(
  request: Request,
  bucket: R2Bucket,
  owner: string,
) {
  const limit = 32 * 1024 * 1024;
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  if (!owner) return reply({ error: "Unauthorized" }, 401);
  if (request.method !== "POST")
    return reply({ error: "Method not allowed" }, 405);
  if (!request.body || Number(request.headers.get("content-length")) > limit)
    return reply({ error: "Invalid size" }, 413);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return reply({ error: "Too large" }, 413);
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
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-")
    return reply({ error: "Invalid PDF" }, 400);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const sha = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const key = "scriptorium/" + owner + "/" + sha;
  if (!(await bucket.head(key)))
    await bucket.put(key, bytes, {
      httpMetadata: { contentType: "application/pdf" },
    });
  return reply({ sourceSha256: sha, sourceKey: key, size }, 201);
}
