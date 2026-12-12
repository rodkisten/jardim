import type { Memory } from "@rodkisten/jardim-contracts";
export function normalizeTag(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  const tag = value
    .trim()
    .replace(/^#/, "")
    .normalize("NFC")
    .toLocaleLowerCase("pt-BR");
  if (/^(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(tag))
    return;
  return tag.length > 0 &&
    tag.length <= 100 &&
    /^[\p{L}\p{N}\p{M}_-]+$/u.test(tag)
    ? tag
    : undefined;
}
export function hashtagParts(text: string) {
  return text
    .split(
      /(https?:\/\/[^\s]+|(?<![\p{L}\p{N}\p{M}_/#])#[\p{L}\p{N}\p{M}_-]+)/gu,
    )
    .map((value) => ({
      value,
      tag:
        value.startsWith("#") && !/^#\d+$/.test(value)
          ? normalizeTag(value)
          : undefined,
    }));
}
export function memoryHashtags(
  memory: Pick<Memory, "title" | "body" | "tags">,
) {
  return [
    ...new Set(
      [
        ...memory.tags.map(normalizeTag),
        ...hashtagParts(memory.title + "\n" + memory.body).map(
          (part) => part.tag,
        ),
      ].filter((tag): tag is string => !!tag),
    ),
  ];
}
export function matchesHashtag(
  memory: Pick<Memory, "title" | "body" | "tags">,
  tag: string,
) {
  return memoryHashtags(memory).includes(tag);
}

export function buildHashtagIndex(memories: readonly Memory[]) {
  const index = new Map<string, Memory[]>();
  for (const memory of memories)
    for (const tag of memoryHashtags(memory)) {
      const bucket = index.get(tag);
      if (bucket) bucket.push(memory);
      else index.set(tag, [memory]);
    }
  return index;
}
