import Dexie, { type Table } from "dexie";
import { culturalStaging } from "./staging";
import type { CulturalPlay } from "./parsers";

export type LibraryPlay = CulturalPlay & {
  id: string;
  syncState: "pending" | "synced";
};

class CulturalLibrary extends Dexie {
  checkpoints!: Table<{ key: string; cursor: number }, string>;
  plays!: Table<LibraryPlay, string>;
  constructor() {
    super("jardim-cultural-library");
    this.version(1).stores({ plays: "id, timestamp, provider, syncState" });
    this.version(2).stores({ checkpoints: "key" });
    this.version(3).stores({ plays: "id, timestamp, provider, syncState, [provider+uri]" });
  }
}
export const culturalLibrary = new CulturalLibrary();

export async function confirmImport(sessionId: string): Promise<number> {
  const session = await culturalStaging.sessions.get(sessionId);
  if (session?.status !== "ready") throw new Error("Import is not ready");
  let offset = 0;
  let inserted = 0;
  while (true) {
    const batch = await culturalStaging.plays
      .where("sessionId")
      .equals(sessionId)
      .offset(offset)
      .limit(500)
      .toArray();
    if (!batch.length) break;
    inserted += await culturalLibrary.transaction(
      "rw",
      culturalLibrary.plays,
      async () => {
        const existing = await culturalLibrary.plays.bulkGet(
          batch.map((play) => play.id),
        );
        const fresh: LibraryPlay[] = [];
        batch.forEach(({ sessionId: _sessionId, ...play }, index) => {
          if (!existing[index]) fresh.push({ ...play, syncState: "pending" });
        });
        await culturalLibrary.plays.bulkAdd(fresh);
        return fresh.length;
      },
    );
    offset += batch.length;
  }
  // Persist the recovery queue before attempting the cloud commit.
  if (navigator.onLine) {
    const { flushCulturalSync } = await import("./sync");
    await flushCulturalSync().catch(() => undefined);
  }
  return inserted;
}
