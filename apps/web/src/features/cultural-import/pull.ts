import { z } from "zod";
import { culturalLibrary } from "./library";

const record = z.object({
  id: z.string().min(1).max(4096),
  provider: z.enum(["spotify", "netflix"]),
  kind: z.enum(["track", "episode", "audiobook", "video"]),
  timestamp: z.iso.datetime(),
  durationMs: z.number().int().nonnegative(),
  title: z.string(),
  creator: z.string().optional(),
  album: z.string().optional(),
  uri: z.string().optional(),
  profile: z.string().optional(),
});
const page = z.object({
  records: z.array(record).max(100),
  cursor: z.number().int().nonnegative(),
  hasMore: z.boolean(),
});
const cursorKey = "server-sequence";

export async function pullCulturalLibrary(
  allowed: () => boolean,
  track?: string,
  onProgress?: (count: number) => void,
): Promise<number> {
  let count = 0;
  const key = track ? "track:" + track : cursorKey;
  let after = (await culturalLibrary.checkpoints.get(key))?.cursor ?? 0;
  for (let i = 0; i < (track ? 100 : onProgress ? Infinity : 10) && allowed() && navigator.onLine; i++) {
    const response = await fetch(
      "/v2/cultural-import?" + new URLSearchParams({ after: String(after), ...(track ? { track } : {}) }),
      {
        credentials: "same-origin",
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
      },
    );
    if (!response.ok) throw new Error("Cultural pull unavailable");
    const result = page.parse(await response.json());
    if (
      result.cursor < after ||
      (result.records.length > 0 && result.cursor === after) ||
      (result.hasMore && !result.records.length)
    )
      throw new Error("Invalid cultural cursor");
    if (track && result.records.some(row => row.provider !== "spotify" || row.uri !== "spotify:track:" + track)) throw new Error("Backend does not support track filtering");
    if (!allowed()) break;
    await culturalLibrary.transaction(
      "rw",
      culturalLibrary.plays,
      culturalLibrary.checkpoints,
      async () => {
        await culturalLibrary.plays.bulkPut(
          result.records.map((play) => ({
            ...play,
            syncState: "synced" as const,
          })),
        );
        const current = await culturalLibrary.checkpoints.get(key);
        await culturalLibrary.checkpoints.put({
          key,
          cursor: Math.max(current?.cursor ?? 0, result.cursor),
        });
      },
    );
    count += result.records.length;
    onProgress?.(count);
    after = result.cursor;
    if (!result.hasMore) return count;
    if (track && i === 99) throw new Error("Track history incomplete");
  }
  if (onProgress) throw new Error("Cultural recovery interrupted");
  return count;
}
