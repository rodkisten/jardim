import Dexie, { type EntityTable } from "dexie";
import {
  Memory,
  resolveNoteTitle,
  mediaTypes,
  PullPage,
  PushReceipt,
  type Operation,
  Capsule,
  Mutation,
  Snapshot,
  Backup,
} from "@rodkisten/jardim-contracts";
// Materialize browser-backed File handles before opening an IndexedDB transaction.
export async function detachedBlob(blob: Blob): Promise<Blob> {
  const bytes = await blob.arrayBuffer();
  if (bytes.byteLength !== blob.size)
    throw new Error("Arquivo incompleto: selecione o original novamente.");
  return new Blob([bytes], { type: blob.type });
}
export type LocalAnnotation = {
  key: string;
  owner: string;
  edition: string;
  id: string;
  unit_id: number;
  kind: "highlight" | "bookmark" | "note";
  color: string | null;
  note: string | null;
  start_offset: number | null;
  end_offset: number | null;
  ordinal?: number;
  reference?: string;
  body?: string;
};

export type AnnotationOperation = {
  operationId: string;
  owner: string;
  edition: string;
  annotationId: string;
  createdAt: number;
} & ({ kind: "create"; annotation: LocalAnnotation } | { kind: "delete" });

export class GardenDB extends Dexie {
  annotationCache!: EntityTable<LocalAnnotation, "key">;
  annotationOutbox!: EntityTable<AnnotationOperation, "operationId">;
  publications!: EntityTable<{ key: string; memory: Memory }, "key">;
  memories!: EntityTable<Memory, "id">;
  outbox!: EntityTable<Operation, "operationId">;
  meta!: EntityTable<{ key: string; value: number }, "key">;
  mutations!: EntityTable<Mutation, "memoryId">;
  versions!: EntityTable<Snapshot & { memoryId: string }, "memoryId">;
  conflicts!: EntityTable<
    { memoryId: string; operation: Mutation; remote: Snapshot },
    "memoryId"
  >;
  attachments!: EntityTable<
    {
      id: string;
      blob: Blob;
      name: string;
      uploaded: number;
      duration?: number;
      original?: Blob;
      originalName?: string;
      originalUploaded?: number;
    },
    "id"
  >;
  capsules!: EntityTable<
    { id: string; payload: Capsule; uploaded: number },
    "id"
  >;
  constructor(name = "jardim-v1") {
    super(name);
    this.version(1).stores({
      memories: "id,createdAt",
      outbox: "operationId",
      meta: "key",
    });
    this.version(2).stores({
      mutations: "memoryId,operationId",
      versions: "memoryId",
      conflicts: "memoryId",
    });
    this.version(3).stores({ attachments: "id,uploaded" });
    this.version(4).stores({ capsules: "id,uploaded" });
    this.version(5).stores({ publications: "key" });
    // Retain existing optimized upload receipts and index originals for resumable R2 transfer.
    this.version(6).stores({ attachments: "id,uploaded,originalUploaded" });
    this.version(7).stores({
      annotationCache: "key,[owner+edition],owner",
      annotationOutbox: "operationId,[owner+edition],owner,createdAt",
    });
    this.version(8).stores({
      lifeEntries: "id,kind,createdAt",
      lifeContexts: "id,kind,name,personId",
      lifeAssets: "id,entryId,kind,createdAt",
    });
    this.version(9).stores({
      lifeIntents: "[collection+id],collection",
    });
    this.version(10).stores({
      lifeVersions: "id,[collection+recordId],entryId,[entryId+recordId],createdAt",
      lifeResolutions: "[collection+id]",
    });
  }
  /** Persist the annotation and its delivery intent in the same transaction. */
  async createAnnotation(input: Omit<LocalAnnotation, "key" | "id">) {
    if (!input.owner || !input.edition)
      throw Error("Annotation scope required");
    const id = crypto.randomUUID();
    const annotation: LocalAnnotation = {
      ...input,
      id,
      key: JSON.stringify([input.owner, input.edition, id]),
    };
    const operation: AnnotationOperation = {
      operationId: crypto.randomUUID(),
      owner: input.owner,
      edition: input.edition,
      annotationId: id,
      createdAt: Date.now(),
      kind: "create",
      annotation,
    };
    await this.transaction(
      "rw",
      this.annotationCache,
      this.annotationOutbox,
      async () => {
        await this.annotationCache.add(annotation);
        await this.annotationOutbox.add(operation);
      },
    );
    return annotation;
  }

  /** Queue deletion even when creation may already be in flight. */
  async deleteAnnotation(owner: string, edition: string, id: string) {
    if (!owner || !edition || !id) throw Error("Annotation scope required");
    const key = JSON.stringify([owner, edition, id]);
    await this.transaction(
      "rw",
      this.annotationCache,
      this.annotationOutbox,
      async () => {
        const annotation = await this.annotationCache.get(key);
        if (!annotation) return;
        await this.annotationOutbox.add({
          operationId: crypto.randomUUID(),
          owner,
          edition,
          annotationId: id,
          createdAt: Date.now(),
          kind: "delete",
        });
        await this.annotationCache.delete(key);
      },
    );
  }

  /** Merge a remote snapshot without discarding unsynchronized local intent. */
  async reconcileAnnotations(
    owner: string,
    edition: string,
    remote: Omit<LocalAnnotation, "key" | "owner" | "edition">[],
  ) {
    if (!owner || !edition) throw Error("Annotation scope required");
    if (new Set(remote.map((item) => item.id)).size !== remote.length) {
      throw Error("Duplicate annotation snapshot identities");
    }
    await this.transaction(
      "rw",
      this.annotationCache,
      this.annotationOutbox,
      async () => {
        const pending = await this.annotationOutbox
          .where("[owner+edition]")
          .equals([owner, edition])
          .toArray();
        const protectedIds = new Set(
          pending.map((operation) => operation.annotationId),
        );
        const existing = await this.listAnnotations(owner, edition);
        const incoming = new Set(remote.map((item) => item.id));
        // The server response is capped; absence alone cannot establish deletion.
        if (remote.length < 500) {
          await this.annotationCache.bulkDelete(
            existing
              .filter(
                (item) => !incoming.has(item.id) && !protectedIds.has(item.id),
              )
              .map((item) => item.key),
          );
        }
        await this.annotationCache.bulkPut(
          remote
            .filter((item) => !protectedIds.has(item.id))
            .map((item) => ({
              ...item,
              owner,
              edition,
              key: JSON.stringify([owner, edition, item.id]),
            })),
        );
      },
    );
  }

  async listAnnotations(owner: string, edition: string) {
    if (!owner || !edition) throw Error("Annotation scope required");
    return this.annotationCache
      .where("[owner+edition]")
      .equals([owner, edition])
      .toArray();
  }

  async plant(
    input: {
      title: string;
      body: string;
      tags: string[];
      richDocument?: Memory["richDocument"];
    },
    files: {
      blob: Blob;
      name: string;
      duration?: number;
      id?: string;
      original?: Blob;
      originalName?: string;
    }[] = [],
    publicationKey?: string,
  ) {
    if (publicationKey) {
      const receipt = await this.publications.get(publicationKey);
      if (receipt) return receipt.memory;
    }
    if (
      files.length > 5 ||
      files.some(
        (file) =>
          (file.duration !== undefined &&
            (!Number.isFinite(file.duration) ||
              file.duration <= 0 ||
              file.duration > 86400)) ||
          (file.original !== undefined &&
            (!file.original.type.startsWith("image/") ||
              !file.original.size ||
              file.original.size > 24 * 1024 * 1024)) ||
          file.blob.size > 12 * 1024 * 1024 ||
          !file.blob.size ||
          !(mediaTypes as readonly string[]).includes(
            file.blob.type.split(";")[0].toLowerCase(),
          ),
      )
    )
      throw Error("Use até 5 arquivos de no máximo 12 MiB.");
    const attachments = await Promise.all(
      files.map(async (file) => ({
        ...file,
        blob: await detachedBlob(file.blob),
        original:
          file.original && file.original !== file.blob
            ? await detachedBlob(file.original)
            : undefined,
        id: file.id ?? crypto.randomUUID(),
        uploaded: 0,
      })),
    );
    const memory = Memory.parse({
      ...input,
      title: resolveNoteTitle(input.title, input.body, input.richDocument),
      body:
        input.body +
        attachments.map((file) => `\n\n[anexo:${file.id}]`).join(""),
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    });
    const op = { operationId: crypto.randomUUID(), memory };
    // A memory must never commit without its delivery operation, even if the tab closes.
    return this.transaction(
      "rw",
      this.memories,
      this.outbox,
      this.attachments,
      this.publications,
      async () => {
        if (publicationKey) {
          const receipt = await this.publications.get(publicationKey);
          if (receipt) return receipt.memory;
        }
        await this.memories.add(memory);
        await this.outbox.add(op);
        await this.attachments.bulkAdd(attachments);
        if (publicationKey)
          await this.publications.add({ key: publicationKey, memory });
        return memory;
      },
    );
  }
  async change(
    id: string,
    input: {
      title: string;
      body: string;
      tags: string[];
      richDocument?: Memory["richDocument"];
    } | null,
  ) {
    await this.transaction(
      "rw",
      this.memories,
      this.mutations,
      this.versions,
      this.conflicts,
      async () => {
        const current = await this.memories.get(id);
        if (!current) throw Error("Memória indisponível neste dispositivo.");
        const pending = await this.mutations.get(id);
        const version = await this.versions.get(id);
        const memory = Memory.parse(
          input
            ? {
                ...current,
                ...input,
                title: resolveNoteTitle(
                  input.title,
                  input.body,
                  input.richDocument,
                ),
              }
            : current,
        );
        if (!input && pending?.kind === "create") {
          await this.mutations.delete(id);
          await this.memories.delete(id);
          return;
        }
        const operation = Mutation.parse({
          operationId: crypto.randomUUID(),
          memoryId: id,
          baseRevision: pending?.baseRevision ?? version?.revision ?? 1,
          kind:
            pending?.kind === "create" && input
              ? "create"
              : input
                ? "edit"
                : "delete",
          memory,
        });
        // Keep the latest local intent; an in-flight receipt may only remove the exact operation it sent.
        await this.mutations.put(operation);
        await this.conflicts.delete(id);
        if (input) await this.memories.put(memory);
        else await this.memories.delete(id);
      },
    );
  }
  async resolve(id: string, choice: "local" | "remote") {
    await this.transaction(
      "rw",
      this.memories,
      this.mutations,
      this.versions,
      this.conflicts,
      async () => {
        const conflict = await this.conflicts.get(id);
        if (!conflict) return;
        await this.versions.put({ ...conflict.remote, memoryId: id });
        if (choice === "remote") {
          if (conflict.remote.deletedAt) await this.memories.delete(id);
          else await this.memories.put(conflict.remote.memory);
        } else {
          const operation = Mutation.parse({
            ...conflict.operation,
            operationId: crypto.randomUUID(),
            baseRevision: conflict.remote.revision,
            kind: conflict.operation.kind === "delete" ? "delete" : "edit",
          });
          await this.mutations.put(operation);
          if (operation.kind !== "delete")
            await this.memories.put(operation.memory);
        }
        await this.conflicts.delete(id);
      },
    );
  }
  async revive(id: string, previous?: Memory) {
    await this.transaction(
      "rw",
      this.memories,
      this.mutations,
      this.versions,
      this.conflicts,
      async () => {
        const version = await this.versions.get(id);
        if (!version) throw Error("Sincronize antes de restaurar.");
        const memory = Memory.parse({
          ...version.memory,
          ...previous,
          id,
          createdAt: version.memory.createdAt,
        });
        await this.mutations.put(
          Mutation.parse({
            operationId: crypto.randomUUID(),
            memoryId: id,
            baseRevision: version.revision,
            kind: "edit",
            memory,
          }),
        );
        await this.memories.put(memory);
        await this.conflicts.delete(id);
      },
    );
  }
  async restore(input: unknown) {
    const backup = Backup.parse(input);
    let added = 0,
      skipped = 0;
    await this.transaction(
      "rw",
      this.memories,
      this.mutations,
      this.versions,
      this.conflicts,
      async () => {
        for (const memory of backup.memories) {
          const local = await this.memories.get(memory.id);
          const version = await this.versions.get(memory.id);
          // Never overwrite local edits or resurrect a known deletion through import.
          if (
            local ||
            version ||
            (await this.mutations.get(memory.id)) ||
            (await this.conflicts.get(memory.id))
          ) {
            skipped++;
            continue;
          }
          await this.memories.add(memory);
          await this.mutations.add(
            Mutation.parse({
              operationId: crypto.randomUUID(),
              memoryId: memory.id,
              baseRevision: 0,
              kind: "create",
              memory,
            }),
          );
          added++;
        }
      },
    );
    return { added, skipped };
  }
}

// Coalesce concurrent callers in this tab; other tabs remain safe through idempotency and transactions.
const activeSyncs = new WeakMap<GardenDB, Promise<void>>();
export function synchronize(
  db: GardenDB,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const active = activeSyncs.get(db);
  if (active) return active;
  const task = exchange(db, fetcher).finally(() => activeSyncs.delete(db));
  activeSyncs.set(db, task);
  return task;
}

export function encodeBatch(candidates: Operation[]) {
  const operations: Operation[] = [];
  let body = "";
  for (const candidate of candidates.slice(0, 50)) {
    const next = JSON.stringify({ operations: [...operations, candidate] });
    // The API accepts 1 MiB. Reserve headroom and measure UTF-8 bytes, not JS characters.
    if (new TextEncoder().encode(next).byteLength > 512 * 1024) break;
    operations.push(candidate);
    body = next;
  }
  if (!operations.length)
    throw new Error("Memória excede o limite de sincronização.");
  return { operations, body };
}

export async function sendCreations(db: GardenDB, fetcher: typeof fetch) {
  while (true) {
    const candidates = await db.outbox.limit(50).toArray();
    if (!candidates.length) break;
    const { operations, body } = encodeBatch(candidates);
    const res = await fetcher("/v1/sync/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (!res.ok)
      throw new Error(
        res.status === 401
          ? "Entre novamente para sincronizar."
          : "Não foi possível enviar. Suas memórias estão neste dispositivo.",
      );
    const data = PushReceipt.parse(await res.json());
    const sent = new Set(operations.map((o) => o.operationId));
    const acknowledged = new Set(data.acknowledged);
    // Unknown/duplicate acknowledgements must never delete unrelated local operations.
    if (
      acknowledged.size !== data.acknowledged.length ||
      data.acknowledged.some((id) => !sent.has(id))
    )
      throw new Error("Confirmação de sincronização inválida.");
    await db.outbox.bulkDelete(data.acknowledged);
    // A partial acknowledgement needs attention, not an immediate infinite retry loop.
    if (acknowledged.size !== operations.length)
      throw new Error(
        "Algumas memórias não foram confirmadas. Elas continuam neste dispositivo.",
      );
  }
}

async function exchange(db: GardenDB, fetcher: typeof fetch) {
  await sendCreations(db, fetcher);
  let more = true;
  while (more) {
    const cursor = (await db.meta.get("cursor"))?.value || 0;
    // Cursor zero is a paginated bootstrap: a new device receives the complete remote diary.
    const endpoint =
      cursor === 0 ? "/v1/sync/bootstrap" : `/v1/sync/pull?cursor=${cursor}`;
    const res = await fetcher(endpoint);
    if (!res.ok)
      throw new Error(
        res.status === 401
          ? "Entre novamente para sincronizar."
          : "Não foi possível receber memórias.",
      );
    const data = PullPage.parse(await res.json());
    if (
      data.cursor < cursor ||
      (data.hasMore && (data.cursor === cursor || !data.memories.length))
    )
      throw new Error("Resposta de sincronização inválida");
    await db.transaction("rw", db.memories, db.meta, async () => {
      // Discard stale pages, not just stale cursor updates.
      const current = (await db.meta.get("cursor"))?.value || 0;
      if (current !== cursor) return;
      await db.memories.bulkPut(data.memories);
      await db.meta.put({
        key: "cursor",
        value: Math.max(current, data.cursor),
      });
    });
    more = data.hasMore;
  }
}

/** Drain only the authenticated scope; retain unacknowledged operations on failure. */
export async function synchronizeAnnotations(
  db: GardenDB,
  owner: string,
  edition: string,
  fetcher: typeof fetch = fetch,
  pull?: () => Promise<void>,
) {
  if (!owner || !edition) throw Error("Annotation scope required");
  if (!navigator.locks)
    throw Error("Annotation synchronization requires Web Locks");
  return navigator.locks.request(
    "jardim-annotations:" + JSON.stringify([owner, edition]),
    async () => {
      const operations = await db.annotationOutbox
        .where("[owner+edition]")
        .equals([owner, edition])
        .toArray();
      // Creation precedes deletion for the same immutable annotation ID, even within one millisecond.
      operations.sort((a, b) =>
        a.kind === b.kind
          ? a.createdAt - b.createdAt
          : a.kind === "create"
            ? -1
            : 1,
      );
      for (const operation of operations) {
        const endpoint = "/faith/scriptorium/annotations";
        const annotation =
          operation.kind === "create" ? operation.annotation : null;
        const response = await fetcher(
          annotation
            ? endpoint
            : endpoint +
                "?" +
                new URLSearchParams({ id: operation.annotationId }),
          annotation
            ? {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-Annotation-Owner": owner,
                },
                body: JSON.stringify({
                  clientId: annotation.id,
                  unitId: annotation.unit_id,
                  kind: annotation.kind,
                  color: annotation.color,
                  note: annotation.note,
                  start: annotation.start_offset,
                  end: annotation.end_offset,
                }),
              }
            : { method: "DELETE", headers: { "X-Annotation-Owner": owner } },
        );
        if (!response.ok)
          throw Error("Annotation synchronization failed: " + response.status);
        const receipt: unknown = await response.json();
        if (
          !receipt ||
          typeof receipt !== "object" ||
          (annotation
            ? !("id" in receipt) || receipt.id !== annotation.id
            : !("ok" in receipt) || receipt.ok !== true)
        ) {
          throw Error("Invalid annotation receipt");
        }
        await db.annotationOutbox.delete(operation.operationId);
      }
      await pull?.();
    },
  );
}
