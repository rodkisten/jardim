import type { CulturalPlay } from "./parsers";

/** Stable identity independent of archive filename and import order. */
export function playbackKey(play: CulturalPlay): string {
  return JSON.stringify([
    play.provider,
    play.kind,
    play.profile ?? "",
    play.timestamp,
    play.durationMs,
    play.uri ?? "",
    play.title,
    play.creator ?? "",
    play.album ?? "",
  ]);
}

/** Preserve multiplicity within an export while making repeated imports idempotent. */
export class PlaybackIdentity {
  private readonly occurrences = new Map<string, number>();

  next(play: CulturalPlay): string {
    const key = playbackKey(play);
    const occurrence = (this.occurrences.get(key) ?? 0) + 1;
    this.occurrences.set(key, occurrence);
    return JSON.stringify([key, occurrence]);
  }
}
