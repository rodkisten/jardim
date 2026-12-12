import { readCsv } from "./csv";
import {
  isNetflixHistory,
  isSpotifyHistory,
  parseNetflixPlay,
  parseSpotifyPlay,
  type CulturalPlay,
} from "./parsers";

type Request = { id: string; path: string; file: Blob; profiles?: string[] };
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage: (message: unknown) => void;
};
const MAX_BYTES = 64 * 1024 * 1024;
const BATCH_SIZE = 500;

scope.onmessage = async ({ data }) => {
  const { id, path, file, profiles } = data;
  try {
    if (file.size > MAX_BYTES)
      throw new Error("History entry exceeds size limit");
    const spotify = isSpotifyHistory(path);
    if (!spotify && !isNetflixHistory(path))
      throw new Error("Unsupported history entry");
    const source = await file.text();
    const parsed: unknown = spotify
      ? JSON.parse(source.replace(/^\uFEFF/, ""))
      : null;
    if (spotify && !Array.isArray(parsed))
      throw new Error("Expected Spotify history array");
    const rows: Iterable<unknown> = spotify
      ? (parsed as unknown[])
      : readCsv(source);
    const batch: CulturalPlay[] = [];
    const foundProfiles = new Set<string>();
    let accepted = 0;
    let rejected = 0;
    let skipped = 0;
    for (const row of rows) {
      const play = spotify
        ? parseSpotifyPlay(row)
        : parseNetflixPlay(row as Record<string, unknown>);
      if (!play) {
        rejected++;
        continue;
      }
      if (play.profile) {
        foundProfiles.add(play.profile);
        if (!profiles?.includes(play.profile)) {
          skipped++;
          continue;
        }
      }
      accepted++;
      batch.push(play);
      if (batch.length >= BATCH_SIZE) {
        scope.postMessage({
          id,
          type: "batch",
          records: batch.splice(0),
          accepted,
          rejected,
          skipped,
        });
      }
    }
    if (batch.length)
      scope.postMessage({
        id,
        type: "batch",
        records: batch,
        accepted,
        rejected,
        skipped,
      });
    scope.postMessage({
      id,
      type: "complete",
      accepted,
      rejected,
      skipped,
      profiles: [...foundProfiles],
    });
  } catch (error) {
    scope.postMessage({
      id,
      type: "error",
      message: error instanceof Error ? error.message : "Import failed",
    });
  }
};
