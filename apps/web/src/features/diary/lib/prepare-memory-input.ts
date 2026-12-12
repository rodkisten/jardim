import { Memory, mediaTypes } from "@rodkisten/jardim-contracts";
import type { ComposerSnapshot } from "@/utils/composer-store";
import { inlineMediaIds } from "@/utils/inline-media";
import { combineNotes } from "@/utils/notes";

export function prepareMemoryInput(value: ComposerSnapshot) {
  const invalid = value.attachments.find(
    (attachment) =>
      attachment.blob.size > 12 * 1024 * 1024 ||
      !mediaTypes.includes(attachment.blob.type as (typeof mediaTypes)[number]),
  );
  if (invalid)
    throw Error(
      "Otimize ou substitua o anexo antes de publicar: " + invalid.name,
    );

  const draft = value.notes
    ? combineNotes(value.draft, value.notes)
    : value.draft;
  const ids = inlineMediaIds(draft.document);
  if (
    [...ids].some(
      (id) => !value.attachments.some((attachment) => attachment.id === id),
    )
  )
    throw Error("Existe um bloco com anexo indisponível.");

  const input = {
    title: draft.title,
    body: draft.body || (value.attachments.length ? "Memória multimídia" : ""),
    tags: [
      ...new Set(
        draft.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
      ),
    ],
    richDocument: draft.document ?? undefined,
  };
  Memory.parse({
    ...input,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  });
  return input;
}
