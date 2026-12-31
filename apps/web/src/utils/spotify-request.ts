import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { BoundedRequestPool } from "./request-pool";
import { measureSpotify, spotifyCount, spotifyTiming } from "./spotify-performance";

const pool = new BoundedRequestPool<unknown>(4);
let cooldownUntil = 0;

export class SpotifyRequestError extends Error {
  constructor(
    readonly status: number,
    readonly retryAt = 0,
  ) {
    super("Spotify indisponível (" + status + ")");
  }
}

export function spotifyRetryAt(value: string | null, now = Date.now()) {
  const seconds = value && /^\d+$/.test(value) ? Number(value) : NaN;
  const date = value && !Number.isFinite(seconds) ? Date.parse(value) : NaN;
  const delay = Number.isFinite(seconds)
    ? seconds * 1000
    : Number.isFinite(date) ? date - now : 60_000;
  return now + Math.max(1000, Math.min(86_400_000, delay));
}

/** Same-tab single-flight, bounded concurrency and provider-wide cooldown.
 * No private response is persisted or cached after the request completes.
 */
export async function spotifyJson(
  path: string,
  signal: AbortSignal,
  priority = 0,
): Promise<unknown> {
  if (!/^\/v2\/spotify\/(track|album|artist|playlist\/items|history|videos|editorial|cultural)\?/.test(path))
    throw Error("Invalid Spotify endpoint");
  signal.throwIfAborted();
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    spotifyCount("request.offline");
    throw new SpotifyRequestError(0);
  }
  const queuedAt = performance.now();
  spotifyCount(pool.hasPending(path) ? "request.join" : "request.new");
  const result = await pool.run(path, async (sharedSignal) => {
    spotifyTiming("request.queue", queuedAt);
    if (Date.now() < cooldownUntil) {
      spotifyCount("request.cooldown");
      throw new SpotifyRequestError(429, cooldownUntil);
    }
    return measureSpotify("request.network", async () => {
      const requestSignal = AbortSignal.any([sharedSignal, AbortSignal.timeout(15_000)]);
      const response = await fetchProtocol(path, { signal: requestSignal });
      const retryAfter = response.headers.get("Retry-After");
      if (response.status === 429 || (response.ok && retryAfter)) {
        cooldownUntil = Math.max(cooldownUntil, spotifyRetryAt(retryAfter));
      }
      if (!response.ok) {
        spotifyCount(response.status === 429 ? "request.rate_limit" : [401, 403].includes(response.status) ? "request.oauth" : "request.error");
        throw new SpotifyRequestError(
          response.status,
          response.status === 429 ? cooldownUntil : spotifyRetryAt(retryAfter),
        );
      }
      return response.json() as Promise<unknown>;
    });
  }, signal, priority);
  signal.throwIfAborted();
  return result;
}
