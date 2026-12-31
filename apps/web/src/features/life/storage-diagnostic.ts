import { lifeDB } from "./store";
import { syncDB } from "../../utils/cloud-sync";
import { db } from "../../utils/db";

export type StorageCode = "OK" | "DISK_OPEN" | "QUOTA" | "BLOCKED" | "UNAVAILABLE" | "TIMEOUT" | "UNKNOWN";

export function storageFailureCode(error: unknown): StorageCode {
  const value = error && typeof error === "object" ? error as { name?: unknown; message?: unknown } : {};
  const name = typeof value.name === "string" ? value.name : "";
  const message = typeof value.message === "string" ? value.message : "";
  if (name === "QuotaExceededError") return "QUOTA";
  if (name === "InvalidStateError" || name === "VersionError" || name === "DatabaseClosedError") return "BLOCKED";
  if (name === "SecurityError" || name === "MissingAPIError") return "UNAVAILABLE";
  if (name === "OpenFailedError" || /database file on disk/i.test(message)) return "DISK_OPEN";
  return "UNKNOWN";
}

async function probe(label: string, read: () => Promise<unknown>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      Promise.resolve().then(read).then(() => "OK" as const, storageFailureCode),
      new Promise<StorageCode>((resolve) => { timer = setTimeout(() => resolve("TIMEOUT"), 8000); }),
    ]);
    return { label, code: result };
  } finally {
    clearTimeout(timer);
  }
}

export async function diagnoseStorage() {
  const checks = await Promise.all([
    probe("Lembranças LIFE", () => lifeDB().entries.count()),
    probe("Mídias LIFE", () => lifeDB().assets.count()),
    probe("Marca de migração", () => lifeDB().meta.get("life-migration-v1")),
    probe("Diário Jardim", () => db.memories.count()),
    probe("Fila cloud local", () => syncDB.outbox.count()),
  ]);
  let usageMiB: number | undefined;
  let quotaMiB: number | undefined;
  try {
    const estimate = await navigator.storage?.estimate?.();
    if (typeof estimate?.usage === "number") usageMiB = Math.round(estimate.usage / 1048576);
    if (typeof estimate?.quota === "number") quotaMiB = Math.round(estimate.quota / 1048576);
  } catch { /* Browser may not expose storage estimates. */ }
  return { checks, usageMiB, quotaMiB };
}
