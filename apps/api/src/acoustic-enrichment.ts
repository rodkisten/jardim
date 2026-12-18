import {
  acousticBatchRequest,
  acousticBatchResponse,
  acousticDimensions,
  validAcousticValue,
  type AcousticBatchResponse,
  type AcousticDimension,
} from "@rodkisten/jardim-contracts";

const RETRY_MS = 60_000;
const MAX_RESPONSE_SIZE = 64 * 1024;
const endpoint = "https://api.reccobeats.com/v1/audio-features";

function retryAfter(header: string | null, now: number) {
  const value =
    header && /^\d+$/.test(header)
      ? now + Number(header) * 1000
      : header
        ? Date.parse(header)
        : NaN;
  return Number.isSafeInteger(value)
    ? Math.max(now + RETRY_MS, value)
    : now + RETRY_MS;
}

async function boundedJson(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw Error("Empty provider response");
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_RESPONSE_SIZE) throw Error("Provider response too large");
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

/** Normalize only measurements associated with an exact requested Spotify URL. */
export function normalizeReccoBeats(
  raw: unknown,
  ids: readonly string[],
  observedAt: string,
) {
  if (
    !raw ||
    typeof raw !== "object" ||
    !("content" in raw) ||
    !Array.isArray(raw.content)
  )
    throw Error("Invalid provider response");
  if (raw.content.length > ids.length) throw Error("Too many provider rows");
  const tracks: {
    spotifyId: string;
    measurements: { dimension: AcousticDimension; value: number }[];
  }[] = [];
  for (const item of raw.content) {
    if (!item || typeof item !== "object") throw Error("Invalid provider row");
    const href = typeof item.href === "string" ? item.href : "";
    const match =
      /^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})$/.exec(href);
    if (!match || !ids.includes(match[1]))
      throw Error("Unexpected provider identity");
    const measurements = acousticDimensions.flatMap((dimension) => {
      const value: unknown = item[dimension === "bpm" ? "tempo" : dimension];
      return typeof value === "number" && validAcousticValue(dimension, value)
        ? [{ dimension, value }]
        : [];
    });
    if (measurements.length) tracks.push({ spotifyId: match[1], measurements });
  }
  return acousticBatchResponse.parse({ status: "ok", observedAt, tracks });
}

/** Authenticated callers supply only catalog IDs; no listening context or credentials leave Jardim. */
export async function acousticEnrichment(
  body: string,
  fetcher: typeof fetch = fetch,
) {
  let ids: string[];
  try {
    ids = acousticBatchRequest.parse(JSON.parse(body)).ids;
  } catch {
    return Response.json(
      { ok: false, code: "INVALID_ACOUSTIC_BATCH" },
      { status: 400 },
    );
  }
  const reply = (value: AcousticBatchResponse) =>
    Response.json(value, {
      headers: { "Cache-Control": "no-store" },
    });
  try {
    const url = new URL(endpoint);
    url.searchParams.set("ids", ids.join(","));
    const response = await fetcher(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    if (response.status === 429 || response.status >= 500) {
      const retryAt = retryAfter(
        response.headers.get("Retry-After"),
        Date.now(),
      );
      await response.body?.cancel();
      return reply({ status: "retry", retryAt });
    }
    if (response.status === 404) {
      await response.body?.cancel();
      return reply({
        status: "ok",
        observedAt: new Date().toISOString(),
        tracks: [],
      });
    }
    if (!response.ok) {
      await response.body?.cancel();
      return reply({ status: "blocked" });
    }
    return reply(
      normalizeReccoBeats(
        await boundedJson(response),
        ids,
        new Date().toISOString(),
      ),
    );
  } catch {
    return reply({ status: "retry", retryAt: Date.now() + RETRY_MS });
  }
}

/** Cache only validated successful catalog measurements, never personal history. */
export async function cachedAcousticEnrichment(
  db: D1Database,
  body: string,
  fetcher: typeof fetch = fetch,
) {
  let ids: string[];
  try {
    ids = [...new Set(acousticBatchRequest.parse(JSON.parse(body)).ids)].sort();
  } catch {
    return acousticEnrichment(body, fetcher);
  }
  const key = "acoustic:v1:" + ids.join(",");
  const now = Date.now();
  try {
    const row = await db.prepare(
      "SELECT payload FROM spotify_metadata_cache WHERE cache_key=? AND expires_at>?",
    ).bind(key, now).first<{ payload: string }>();
    if (row) {
      const cached = acousticBatchResponse.parse(JSON.parse(row.payload));
      if (cached.status === "ok" && cached.tracks.every((track) => ids.includes(track.spotifyId)))
        return Response.json(cached, { headers: { "Cache-Control": "no-store", "X-Acoustic-Cache": "HIT" } });
    }
  } catch {
    // Cache failures do not block provider access.
  }
  const response = await acousticEnrichment(JSON.stringify({ ids }), fetcher);
  if (!response.ok) return response;
  const result = acousticBatchResponse.parse(await response.clone().json());
  if (result.status === "ok") {
    const ttl = result.tracks.length === ids.length ? 7 * 86400000 : 3600000;
    try {
      await db.prepare(
        "INSERT INTO spotify_metadata_cache(cache_key,payload,fetched_at,expires_at) VALUES(?,?,?,?) ON CONFLICT(cache_key) DO UPDATE SET payload=excluded.payload,fetched_at=excluded.fetched_at,expires_at=excluded.expires_at",
      ).bind(key, JSON.stringify(result), now, now + ttl).run();
    } catch {
      // Return valid measurements even when persistence fails.
    }
  }
  return response;
}
