import type { LifeAsset } from "./asset-domain";
import { lifeDB, saveEntry, type LifeEntry } from "./store";

export type OcrSource = Pick<LifeAsset, "id" | "name" | "entryId" | "sha256">;

function marker(asset: OcrSource) {
  return "Texto reconhecido · " + asset.name + " · OCR:" + asset.id + ":" + asset.sha256;
}

export function hasApprovedOcr(entry: LifeEntry, asset: OcrSource) {
  const lines = entry.narrative.split("\n");
  return lines.includes(marker(asset)) ||
    lines.includes("Texto reconhecido · " + asset.name);
}

export async function approveLifeOcr(asset: OcrSource, input: string, expected?: LifeEntry) {
  const text = input.trim();
  if (!text) throw new Error("Texto vazio.");
  const db = lifeDB();
  const current = await db.assets.get(asset.id);
  if (!current || !asset.sha256 || current.sha256 !== asset.sha256 ||
    current.entryId !== asset.entryId || current.name !== asset.name)
    throw new Error("Imagem alterada ou excluída.");
  const entry = expected ?? await db.entries.get(asset.entryId);
  if (!entry || entry.id !== asset.entryId) throw new Error("Lembrança indisponível.");
  if (hasApprovedOcr(entry, asset)) return false;
  const excerpt = marker(asset) + "\n" + text;
  const narrative = [entry.narrative, excerpt].filter(Boolean).join("\n\n");
  if (narrative.length > 20000) throw new Error("Texto excede o limite da lembrança.");
  const document = entry.document ? {
    ...entry.document,
    content: [...(entry.document.content ?? []), ...excerpt.split("\n").filter(Boolean).map((line) => ({
      type: "paragraph", content: [{ type: "text", text: line }],
    }))],
  } : entry.document;
  await saveEntry({ ...entry, narrative, document, updatedAt: Date.now() }, entry);
  return true;
}

export async function pendingOcr(batch: string, skipped: ReadonlySet<string>) {
  const db = lifeDB();
  const entries = new Map((await db.entries.toArray()).map((entry) => [entry.id, entry]));
  const sources: OcrSource[] = [];
  await db.assets.where("kind").equals("image").each((asset) => {
    const entry = entries.get(asset.entryId);
    if (!asset.sha256 || !entry || skipped.has(asset.id) || hasApprovedOcr(entry, asset)) return;
    if (batch && (!entry.title.startsWith(batch + " · ") || !asset.name.startsWith(batch + "-"))) return;
    sources.push({ id: asset.id, name: asset.name, entryId: asset.entryId, sha256: asset.sha256 });
  });
  return sources.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export async function recognizeLifeOcr(source: OcrSource, signal: AbortSignal) {
  const asset = await lifeDB().assets.get(source.id);
  if (!asset || asset.sha256 !== source.sha256 || asset.entryId !== source.entryId)
    throw new Error("Imagem alterada ou excluída.");
  signal.throwIfAborted();
  const { recognizeImage } = await import("../../utils/image-ocr-engine");
  return recognizeImage(asset.blob, signal);
}
