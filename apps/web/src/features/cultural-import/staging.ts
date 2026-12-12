import Dexie, { type Table } from "dexie";
import type { CulturalPlay } from "./parsers";

export type StagedPlay = CulturalPlay & { id: string; sessionId: string };
export type ImportSession = {
  id: string;
  status: "staging" | "ready" | "cancelled" | "failed";
  updatedAt: number;
};

class CulturalStaging extends Dexie {
  plays!: Table<StagedPlay, [string, string]>;
  sessions!: Table<ImportSession, string>;

  constructor() {
    super("jardim-cultural-staging");
    this.version(1).stores({
      plays: "[sessionId+id], sessionId",
      sessions: "id, status, updatedAt",
    });
  }
}

export const culturalStaging = new CulturalStaging();

export async function stageBatch(
  sessionId: string,
  records: Array<CulturalPlay & { id: string }>,
): Promise<void> {
  await culturalStaging.transaction(
    "rw",
    culturalStaging.plays,
    culturalStaging.sessions,
    async () => {
      const session = await culturalStaging.sessions.get(sessionId);
      if (session?.status !== "staging")
        throw new Error("Import session is not active");
      await culturalStaging.plays.bulkPut(
        records.map((record) => ({ ...record, sessionId })),
      );
      await culturalStaging.sessions.update(sessionId, {
        updatedAt: Date.now(),
      });
    },
  );
}

export async function discardSession(sessionId: string): Promise<void> {
  await culturalStaging.transaction(
    "rw",
    culturalStaging.plays,
    culturalStaging.sessions,
    async () => {
      await culturalStaging.plays.where("sessionId").equals(sessionId).delete();
      await culturalStaging.sessions.delete(sessionId);
    },
  );
}
