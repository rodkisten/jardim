import Dexie, { type Table } from "dexie"
import type { ComposerAttachment } from "../../utils/composer-store"
export type StudioLocation = {
  latitude: number
  longitude: number
  accuracy: number
}
export type StudioRecording = ComposerAttachment & {
  id: string
  title: string
  createdAt: number
  location?: StudioLocation
  mediaId?: string
  rawId?: string
  catalogSynced?: boolean
  raw?: Blob
  diagnostics?: Record<string, unknown>
}
export type StudioMasterVersion = {
  id: string
  recordingId: string
  createdAt: number
  strength: number
  blob: Blob
  metrics?: Record<string, unknown>
}
class StudioDB extends Dexie {
  masters!: Table<StudioMasterVersion, string>
  recordings!: Table<StudioRecording, string>
  constructor() {
    super("jardim-studio")
    this.version(1).stores({ recordings: "id,createdAt" })
    this.version(2).stores({
      recordings: "id,createdAt",
      masters: "id,recordingId,createdAt",
    })
  }
}
export const studioDb = new StudioDB()
