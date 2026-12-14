import Dexie, { type Table } from "dexie";
import type { ComposerAttachment } from "../../utils/composer-store";
export type StudioLocation = { latitude: number; longitude: number; accuracy: number };
export type StudioRecording = ComposerAttachment & { id: string; title: string; createdAt: number; location?: StudioLocation; mediaId?: string; raw?: Blob; diagnostics?: Record<string, unknown> };
class StudioDB extends Dexie {
  recordings!: Table<StudioRecording, string>;
  constructor() { super("jardim-studio"); this.version(1).stores({ recordings: "id,createdAt" }); }
}
export const studioDb = new StudioDB();
