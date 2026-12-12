import type { Note } from "./notes";
import Dexie, { type Table } from "dexie";
import { type Draft, readDraft } from "./draft";
export type ComposerAttachment = {
  blob: Blob;
  name: string;
  lastModified: number;
  id?: string;
  original?: Blob;
  originalName?: string;
  optimizing?: boolean;
};
export type ComposerSnapshot = {
  id: "current";
  revision?: string;
  draft: Draft;
  attachments: ComposerAttachment[];
  notes?: Note[];
};
type StoredDraft = Omit<ComposerSnapshot, "attachments"> & {
  attachmentIds?: string[];
  attachments?: ComposerAttachment[];
};
type StoredAttachment = ComposerAttachment & { id: string };

export class ComposerDB extends Dexie {
  drafts!: Table<StoredDraft, string>;
  attachments!: Table<StoredAttachment, string>;
  generations!: Table<{ id: "current"; revision: string }, string>;
  constructor(name = "jardim-composer") {
    super(name);
    this.version(1).stores({ drafts: "id" });
    this.version(2)
      .stores({ drafts: "id", attachments: "id" })
      .upgrade(async (tx) => {
        const drafts = tx.table<StoredDraft, string>("drafts");
        const row = await drafts.get("current");
        if (!row) return;
        const attachments = (row.attachments ?? []).map((attachment) => ({
          ...attachment,
          id: attachment.id ?? crypto.randomUUID(),
        }));
        await tx.table("attachments").bulkPut(attachments);
        const { attachments: _legacy, ...metadata } = row;
        await drafts.put({
          ...metadata,
          attachmentIds: attachments.map((a) => a.id),
        });
      });
    this.version(3).stores({
      drafts: "id",
      attachments: "id",
      generations: "id",
    });
  }
}
export const composer = new ComposerDB();
export async function loadComposer(db = composer): Promise<ComposerSnapshot> {
  return db.transaction(
    "r",
    db.drafts,
    db.attachments,
    db.generations,
    async () => {
      const row = await db.drafts.get("current");
      if (!row) {
        const generation = await db.generations.get("current");
        return {
          id: "current",
          revision: generation?.revision,
          draft: generation
            ? { title: "", body: "", tags: "", document: null }
            : readDraft(),
          attachments: [],
        };
      }
      const attachments = await db.attachments.bulkGet(row.attachmentIds ?? []);
      return {
        id: "current",
        revision: row.revision,
        draft: row.draft,
        notes: row.notes,
        attachments: attachments.filter(
          (a): a is StoredAttachment => a !== undefined,
        ),
      };
    },
  );
}
// Cache only successfully committed attachment references, never uncommitted writes.
const savedAttachments = new WeakMap<ComposerDB, ComposerAttachment[]>();

// Materialize browser-backed File handles before opening an IndexedDB transaction.
async function detachedBlob(blob: Blob): Promise<Blob> {
  const bytes = await blob.arrayBuffer();
  if (bytes.byteLength !== blob.size)
    throw new Error("Arquivo incompleto: selecione o original novamente.");
  return new Blob([bytes], { type: blob.type });
}
export class ComposerConflictError extends Error {
  constructor() {
    super(
      "O rascunho mudou em outra aba. Preserve suas alterações antes de recarregar.",
    );
    this.name = "ComposerConflictError";
  }
}
export async function saveComposer(
  snapshot: ComposerSnapshot,
  db = composer,
  expectedRevision = snapshot.revision,
) {
  const revision = crypto.randomUUID();
  const previous = savedAttachments.get(db);
  const attachments = snapshot.attachments.map((a) => ({
    ...a,
    id: a.id ?? crypto.randomUUID(),
  }));
  const ids = attachments.map((a) => a.id);
  const changed = attachments.filter((a, index) => {
    const old = previous?.find((item) => item.id === a.id);
    return !old || old !== snapshot.attachments[index];
  });
  const detached = await Promise.all(
    changed.map(async (attachment) => ({
      ...attachment,
      blob: await detachedBlob(attachment.blob),
      original: attachment.original
        ? await detachedBlob(attachment.original)
        : undefined,
    })),
  );
  return db
    .transaction("rw", db.drafts, db.attachments, db.generations, async () => {
      const row = await db.drafts.get("current");
      const actual =
        row?.revision ?? (await db.generations.get("current"))?.revision;
      if (actual !== expectedRevision) throw new ComposerConflictError();
      await db.generations.put({ id: "current", revision });
      if (detached.length) await db.attachments.bulkPut(detached);
      const existing = await db.attachments.toCollection().primaryKeys();
      const removed = existing.filter((id) => !ids.includes(id));
      if (removed.length) await db.attachments.bulkDelete(removed);
      await db.drafts.put({
        id: snapshot.id,
        revision,
        draft: snapshot.draft,
        notes: snapshot.notes,
        attachmentIds: ids,
      });
    })
    .then(() => {
      savedAttachments.set(db, snapshot.attachments);
      return revision;
    });
}
export function clearComposer(db = composer, expectedRevision?: string) {
  const guarded = arguments.length >= 2;
  return db
    .transaction("rw", db.drafts, db.attachments, db.generations, async () => {
      const actual =
        (await db.drafts.get("current"))?.revision ??
        (await db.generations.get("current"))?.revision;
      if (guarded && actual !== expectedRevision)
        throw new ComposerConflictError();
      // Retain a generation after clearing to prevent stale tabs resurrecting a published draft.
      await db.generations.put({
        id: "current",
        revision: crypto.randomUUID(),
      });
      await db.drafts.delete("current");
      await db.attachments.clear();
    })
    .then(() => {
      savedAttachments.delete(db);
    });
}
export function appendAttachments(
  current: ComposerAttachment[],
  incoming: File[],
  allowed: readonly string[],
  stageImages = false,
) {
  const next = [...current];
  for (const file of incoming) {
    if (!allowed.includes(file.type))
      throw Error("Formato de anexo não suportado: " + file.name);
    const limit = stageImages && file.type.startsWith("image/") ? 24 : 12;
    if (file.size > limit * 1024 * 1024)
      throw Error("Anexo excede " + limit + " MB: " + file.name);
    if (
      next.some(
        (a) =>
          a.name === file.name &&
          a.blob.size === file.size &&
          a.lastModified === file.lastModified,
      )
    )
      continue;
    next.push({
      blob: file,
      name: file.name,
      lastModified: file.lastModified,
      id: crypto.randomUUID(),
    });
  }
  if (next.length > 5) throw Error("Adicione até cinco anexos.");
  return next;
}

export function replaceAttachment(
  current: ComposerAttachment[],
  id: string,
  file: File,
  allowed: readonly string[],
) {
  if (!allowed.includes(file.type) || file.size > 12 * 1024 * 1024)
    throw Error("Resultado inválido ou maior que 12 MB");
  return current.map((a) =>
    a.id === id
      ? {
          ...a,
          original: a.original ?? a.blob,
          originalName: a.originalName ?? a.name,
          blob: file,
          name: file.name,
          lastModified: file.lastModified,
        }
      : a,
  );
}
