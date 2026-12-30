import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { BoundedRequestPool } from "./request-pool";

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
  const result = await pool.run(path, async (sharedSignal) => {
    if (Date.now() < cooldownUntil)
      throw new SpotifyRequestError(429, cooldownUntil);
    const response = await fetchProtocol(path, { signal: sharedSignal });
    const retryAfter = response.headers.get("Retry-After");
    if (response.status === 429 || (response.ok && retryAfter)) {
      cooldownUntil = Math.max(cooldownUntil, spotifyRetryAt(retryAfter));
    }
    if (!response.ok)
      throw new SpotifyRequestError(
        response.status,
        response.status === 429 ? cooldownUntil : spotifyRetryAt(retryAfter),
      );
    return response.json() as Promise<unknown>;
  }, signal, priority);
  signal.throwIfAborted();
  return result;
}
