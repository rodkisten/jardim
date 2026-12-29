import { renderOrbImage } from "./orb-media";
import { generateWaveform } from "./audio-waveform";
import { enqueueStoredAudio } from "./audio-transcript-queue";
import { audioTranscriptionEnabled } from "./audio-transcript-read";
import { z, mediaTypes } from "@rodkisten/jardim-contracts";
const MAX = 12 * 1024 * 1024;
const ORIGINAL_MAX = 24 * 1024 * 1024;
const allowed = new Set<string>(mediaTypes);
const lifeDocumentTypes = new Set(["application/pdf", "text/plain"]);

function mediaStorageKey(id: string, original: boolean, privateLife: boolean) {
  const key = original ? `original/${id}` : id;
  return privateLife ? `life/${key}` : key;
}

function hex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
export async function media(
  request: Request,
  env: Env,
  id: string,
  original = false,
  privateLife = false,
) {
  if (!z.uuid().safeParse(id).success)
    return new Response("ID inválido", { status: 400 });
  // Keep originals in a distinct immutable namespace, separate from optimized media IDs.
  const storageKey = mediaStorageKey(id, original, privateLife);
  const maxSize = privateLife ? 50 * 1024 * 1024 : original ? ORIGINAL_MAX : MAX;
  if (request.method === "PUT") {
    const type = (request.headers.get("Content-Type") || "")
      .split(";")[0]
      .toLowerCase();
    const duration = request.headers.has("X-Media-Duration")
      ? Number(request.headers.get("X-Media-Duration"))
      : undefined;
    if (
      duration !== undefined &&
      (!Number.isFinite(duration) || duration <= 0 || duration > 86400)
    )
      return Response.json({ error: "Duração inválida" }, { status: 400 });
    if (
      original
        ? !type.startsWith("image/") || type === "image/svg+xml"
        : !allowed.has(type) && !(privateLife && lifeDocumentTypes.has(type))
    )
      return Response.json({ error: "Formato não permitido" }, { status: 415 });
    if (Number(request.headers.get("Content-Length") || 0) > maxSize)
      return Response.json(
        { error: "Limite de 12 MiB por arquivo" },
        { status: 413 },
      );
    const reader = request.body?.getReader();
    if (!reader) return new Response("Arquivo vazio", { status: 400 });
    let size = 0;
    const chunks: Uint8Array[] = [];
    // Both advertised and actual sizes are bounded; neither chunked uploads nor false headers bypass the limit.
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxSize) {
        await reader.cancel();
        return new Response("Arquivo muito grande", { status: 413 });
      }
      chunks.push(value);
    }
    if (!size) return new Response("Arquivo vazio", { status: 400 });
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const digest = hex(await crypto.subtle.digest("SHA-256", bytes));
    // Conditional put protects an immutable artifact ID when two retries arrive concurrently.
    const existing = await env.MEDIA.head(storageKey);
    if (existing)
      return existing.customMetadata?.sha256 === digest &&
        existing.httpMetadata?.contentType === type
        ? Response.json({ id, size, type })
        : new Response("ID de arquivo já utilizado", { status: 409 });
    const encodedName = original
      ? request.headers.get("X-Media-Original-Name")
      : null;
    if (
      encodedName &&
      (encodedName.length > 1536 ||
        !/^([^%]|%[0-9a-fA-F]{2})+$/.test(encodedName))
    )
      return Response.json({ error: "Nome inválido" }, { status: 400 });
    const stored = await env.MEDIA.put(storageKey, bytes, {
      onlyIf: { etagDoesNotMatch: "*" },
      httpMetadata: { contentType: type },
      customMetadata: {
        sha256: digest,
        ...(duration ? { duration: String(duration) } : {}),
        ...(original && encodedName ? { originalName: encodedName } : {}),
      },
    });
    if (!stored) {
      const winner = await env.MEDIA.head(storageKey);
      return winner?.customMetadata?.sha256 === digest
        ? Response.json({ id, size, type })
        : new Response("Arquivo conflitante", { status: 409 });
    }
    if (!privateLife && !original && type.startsWith("audio/") && audioTranscriptionEnabled(env)) {
      try {
        await enqueueStoredAudio(env, id, stored);
      } catch {
        // The R2 upload is durable; the scheduled scan repairs missed jobs.
        console.warn("audio.transcript_enqueue_failed");
      }
    }
    return Response.json({ id, size, type }, { status: 201 });
  }
  if (!privateLife && original && request.method === "GET" && !request.headers.has("Range")) {
    const query = new URL(request.url).searchParams;
    if (query.get("optimize") === "1") {
      const dimension = Number(query.get("dimension"));
      const quality = Number(query.get("quality"));
      const format = query.get("format");
      if (
        !Number.isInteger(dimension) ||
        dimension < 512 ||
        dimension > 4000 ||
        !Number.isInteger(quality) ||
        quality < 30 ||
        quality > 95 ||
        (format !== "webp" && format !== "avif")
      )
        return new Response("Opções inválidas", { status: 400 });
      const source = await env.MEDIA.get(storageKey);
      if (!source) return new Response("Não encontrado", { status: 404 });
      return (
        (await renderOrbImage(env, source, "upload/" + id, {
          width: dimension,
          height: dimension,
          quality,
          format,
          fit: "contain",
        })) ?? new Response("Renderização indisponível", { status: 503 })
      );
    }
  }
  if (!privateLife && !original && request.method === "GET" && !request.headers.has("Range")) {
    const query = new URL(request.url).searchParams;
    if (query.get("waveform") === "1") {
      const head = await env.MEDIA.head(storageKey);
      if (!head || !head.httpMetadata?.contentType?.startsWith("audio/"))
        return new Response(null, { status: 404 });
      const cacheKey = "waveforms/v1/" + id + "/" + head.etag + ".json";
      const sidecar = await env.MEDIA.get(cacheKey);
      if (!sidecar) return generateWaveform(env, id, head.etag, cacheKey);
      return new Response(sidecar.body, {
        headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
      });
    }
    const preset = query.get("preset");
    if (preset === "thumbnail" || preset === "preview" || preset === "cover") {
      const source = await env.MEDIA.get(storageKey);
      if (source) {
        const rendered = await renderOrbImage(
          env,
          source,
          "attachment/" + id,
          preset,
        );
        if (rendered) return rendered;
      }
    }
  }
  if (request.method === "GET" || request.method === "HEAD") {
    const head = await env.MEDIA.head(storageKey);
    if (!head) return new Response("Não encontrado", { status: 404 });
    const headers = new Headers({
      "Content-Type":
        head.httpMetadata?.contentType || "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      ...(original || lifeDocumentTypes.has(head.httpMetadata?.contentType ?? "")
        ? { "Content-Disposition": "attachment" }
        : {}),
      "Accept-Ranges": "bytes",
      ETag: head.httpEtag,
    });
    if (original && head.customMetadata?.originalName)
      headers.set("X-Media-Original-Name", head.customMetadata.originalName);
    // Recorder WebM may omit duration. Preserve the bounded recording hint without altering original bytes.
    const duration = Number(head.customMetadata?.duration);
    if (Number.isFinite(duration) && duration > 0 && duration <= 86400)
      headers.set("X-Media-Duration", String(duration));
    // Explicit single-range handling supports Safari's media probes without buffering the original.
    const range = request.headers.get("range");
    let start = 0,
      end = head.size - 1;
    if (range) {
      const match = range.match(/^bytes=(\d*)-(\d*)$/);
      if (!match || (!match[1] && !match[2]))
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${head.size}` },
        });
      if (!match[1]) start = Math.max(0, head.size - Number(match[2]));
      else {
        start = Number(match[1]);
        if (match[2]) end = Math.min(end, Number(match[2]));
      }
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        start > end ||
        start >= head.size
      )
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${head.size}` },
        });
      headers.set("Content-Range", `bytes ${start}-${end}/${head.size}`);
    }
    headers.set("Content-Length", String(end - start + 1));
    if (request.method === "HEAD")
      return new Response(null, { headers, status: range ? 206 : 200 });
    const object = await env.MEDIA.get(
      storageKey,
      range ? { range: { offset: start, length: end - start + 1 } } : undefined,
    );
    return new Response(object?.body || null, {
      status: range ? 206 : 200,
      headers,
    });
  }
  return new Response("Método inválido", { status: 405 });
}
