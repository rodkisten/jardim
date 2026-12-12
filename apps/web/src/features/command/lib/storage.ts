import Dexie, { type Table } from "dexie";

export type CommandPreference = {
  key: string;
  favorite: boolean;
  usedAt: number;
};
export const commandDB = new Dexie("jardim-command") as Dexie & {
  preferences: Table<CommandPreference, string>;
};
commandDB.version(1).stores({ preferences: "key,usedAt" });
