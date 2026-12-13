type WaveformEnv = Env & {
  ORB_MEDIA?: R2Bucket;
  ORB_MEDIA_API?: Fetcher;
  ORB_MEDIA_TOKEN?: string;
};

export function validWaveform(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return v.schemaVersion === 1 && v.sampleRate === 8000 &&
    typeof v.durationMs === "number" && Number.isInteger(v.durationMs) &&
    v.durationMs > 0 && v.durationMs <= 1800000 &&
    Array.isArray(v.peaks) && v.peaks.length === 1024 &&
    v.peaks.every((p: unknown) => typeof p === "number" && Number.isInteger(p) && p >= 0 && p <= 255);
}

export async function generateWaveform(env: WaveformEnv, id: string, etag: string, cacheKey: string): Promise<Response> {
  const { ORB_MEDIA, ORB_MEDIA_API, ORB_MEDIA_TOKEN } = env;
  const unavailable = () => new Response(null, { status: 503 });
  if (!ORB_MEDIA || !ORB_MEDIA_API || !ORB_MEDIA_TOKEN) return unavailable();
  try {
    const key = "originals/tenants/jardim/audio/" + id + "/" + etag;
    if (!(await ORB_MEDIA.head(key))) {
      const source = await env.MEDIA.get(id);
      if (!source) return new Response(null, { status: 404 });
      const type = source.httpMetadata?.contentType ?? "";
      if (source.etag !== etag || !type.startsWith("audio/") || source.size <= 0 || source.size > 12 * 1024 * 1024) {
        await source.body.cancel();
        return unavailable();
      }
      await ORB_MEDIA.put(key, source.body, {
        onlyIf: { etagDoesNotMatch: "*" },
        httpMetadata: { contentType: type },
      });
    }
    const result = await ORB_MEDIA_API.fetch(new Request("https://media.migos.club/v1/audio/waveform", {
      method: "POST",
      headers: { Authorization: "Bearer " + ORB_MEDIA_TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
      redirect: "manual",
      signal: AbortSignal.timeout(110000),
    }));
    if (!result.ok) {
      await result.body?.cancel();
      return unavailable();
    }
    const reader = result.body?.getReader();
    if (!reader) return unavailable();
    const decoder = new TextDecoder();
    let size = 0;
    let raw = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 16384) return unavailable();
        raw += decoder.decode(value, { stream: true });
      }
      raw += decoder.decode();
    } finally {
      await reader.cancel().catch(() => undefined);
      reader.releaseLock();
    }
    const payload: unknown = JSON.parse(raw);
    if (!validWaveform(payload) || (await env.MEDIA.head(id))?.etag !== etag) return unavailable();
    await env.MEDIA.put(cacheKey, JSON.stringify(payload), {
      httpMetadata: { contentType: "application/json" },
    });
    return Response.json(payload, { headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    console.warn("audio.waveform.generation_failed");
    return unavailable();
  }
}
