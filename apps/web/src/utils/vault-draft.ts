import { RichDocument } from "@rodkisten/jardim-contracts";
import { z } from "zod";
import { key } from "./vault";
import {
  loadComposer,
  saveComposer,
  composer,
  type ComposerSnapshot,
} from "./composer-store";
const limit = 128 * 1024 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const magic = encoder.encode("JARDIMD1");
const document = RichDocument.nullable();
const metadata = z.object({
  draft: z.object({
    title: z.string().max(160),
    body: z.string().max(20000),
    tags: z.string().max(1000),
    document,
  }),
  notes: z
    .array(
      z.object({
        id: z.string().uuid(),
        title: z.string().max(160),
        body: z.string().max(20000),
        document,
      }),
    )
    .max(100)
    .optional(),
  attachments: z
    .array(
      z.object({
        id: z.string().uuid().optional(),
        name: z.string().max(512),
        lastModified: z.number().finite(),
        type: z.string().max(200),
        size: z
          .number()
          .int()
          .min(0)
          .max(24 * 1024 * 1024),
        original: z
          .object({
            name: z.string().max(512),
            type: z.string().max(200),
            size: z
              .number()
              .int()
              .min(0)
              .max(24 * 1024 * 1024),
          })
          .optional(),
      }),
    )
    .max(5),
});
export async function exportDraft(
  snapshot: ComposerSnapshot,
  password: string,
) {
  const meta = metadata.parse({
    draft: snapshot.draft,
    notes: snapshot.notes,
    attachments: snapshot.attachments.map((a) => ({
      id: a.id,
      name: a.name,
      lastModified: a.lastModified,
      type: a.blob.type,
      size: a.blob.size,
      original: a.original
        ? {
            name: a.originalName ?? a.name,
            type: a.original.type,
            size: a.original.size,
          }
        : undefined,
    })),
  });
  const bytes = encoder.encode(JSON.stringify(meta));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, bytes.length);
  const parts = [
    new Blob([length, bytes]),
    ...snapshot.attachments.flatMap((a) =>
      a.original ? [a.blob, a.original] : [a.blob],
    ),
  ];
  const plain = new Blob(parts);
  if (plain.size > limit) throw Error("Rascunho excede 128 MiB.");
  const header = new Uint8Array(36);
  header.set(magic);
  header.set(crypto.getRandomValues(new Uint8Array(28)), 8);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: header.slice(24), additionalData: header },
    await key(password, header.slice(8, 24)),
    await plain.arrayBuffer(),
  );
  return new Blob([header, encrypted], { type: "application/octet-stream" });
}
export async function importDraft(
  file: Blob,
  password: string,
): Promise<ComposerSnapshot> {
  if (file.size < 56 || file.size > limit + 52)
    throw Error("Arquivo de rascunho inválido.");
  const header = new Uint8Array(await file.slice(0, 36).arrayBuffer());
  if (!magic.every((v, i) => header[i] === v))
    throw Error("Formato de rascunho desconhecido.");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: header.slice(24), additionalData: header },
    await key(password, header.slice(8, 24)),
    await file.slice(36).arrayBuffer(),
  );
  const length = new DataView(plain).getUint32(0);
  if (length > plain.byteLength - 4) throw Error("Manifesto inválido.");
  const meta = metadata.parse(
    JSON.parse(decoder.decode(plain.slice(4, 4 + length))),
  );
  let offset = 4 + length;
  function read(size: number, type: string) {
    if (offset + size > plain.byteLength) throw Error("Anexo truncado.");
    const blob = new Blob([plain.slice(offset, offset + size)], { type });
    offset += size;
    return blob;
  }
  const attachments = meta.attachments.map((a) => ({
    id: a.id,
    name: a.name,
    lastModified: a.lastModified,
    blob: read(a.size, a.type),
    original: a.original ? read(a.original.size, a.original.type) : undefined,
    originalName: a.original?.name,
  }));
  if (offset !== plain.byteLength) throw Error("Dados excedentes.");
  return { id: "current", draft: meta.draft, notes: meta.notes, attachments };
}
export async function restoreDraft(snapshot: ComposerSnapshot, db = composer) {
  const current = await loadComposer(db);
  if (
    current.draft.title ||
    current.draft.body ||
    current.draft.tags ||
    current.draft.document?.content?.length ||
    current.attachments.length ||
    current.notes?.some((n) => n.title || n.body || n.document?.content?.length)
  )
    throw Error(
      "Já existe um rascunho. Exporte e encerre-o antes de restaurar.",
    );
  return saveComposer(
    { ...snapshot, revision: current.revision },
    db,
    current.revision,
  );
}
