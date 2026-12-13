import Dexie, { type Table } from "dexie";
import type { MissalEdition } from "./missal";

export type StoredMissal = {
  key: "active";
  importId: string;
  edition: MissalEdition;
  importedAt: string;
};

type MissalMark = { id: string; marked: boolean };

class MissalDB extends Dexie {
  editions!: Table<StoredMissal, string>;
  marks!: Table<MissalMark, string>;

  constructor() {
    super("jardim-missal");
    this.version(1).stores({ editions: "key", marks: "id" });
  }
}

export const missalDb = new MissalDB();

export async function storeMissal(edition: MissalEdition) {
  // This explicit local import replaces the active edition only; old marks remain intact.
  await missalDb.editions.put({
    key: "active",
    importId: crypto.randomUUID(),
    edition,
    importedAt: new Date().toISOString(),
  });
}
