export type EditorialBlock = {
  start: number;
  end: number;
  kind: "paragraph" | "heading" | "note" | "rule" | "argument";
};

/** Partition the exact source string; annotation offsets must never change. */
export function editorialBlocks(body: string): EditorialBlock[] {
  const blocks: EditorialBlock[] = [];
  const boundary =
    /(?:^[ \t]*[_=*\-]{8,}[ \t]*(?=\r?$)|\r?\n[ \t]*\r?\n(?:[ \t]*\r?\n)*)/gm;
  let start = 0;
  const add = (end: number, kind?: EditorialBlock["kind"]) => {
    if (end <= start) return;
    const value = body.slice(start, end).trim();
    const type =
      kind ??
      (/^\[\d+\]/.test(value)
        ? "note"
        : /^(?:(?:BOOK|CHAPTER|LECTURE|HOMILY|ORATION)\s+[\w-]+\.|(?:Introduction|Preface|Contents|Argument)\.?$)/i.test(
              value,
            ) && value.length < 180
          ? "heading"
          : value.length > 60 &&
              /[A-Z]{3}/.test(value) &&
              value === value.toUpperCase()
            ? "argument"
            : "paragraph");
    blocks.push({ start, end, kind: type });
    start = end;
  };
  for (const match of body.matchAll(boundary)) {
    const index = match.index;
    const end = index + match[0].length;
    if (/^\s*[_=*\-]{8,}\s*$/.test(match[0])) {
      add(index);
      add(end, "rule");
    } else if (body.slice(start, index).trim()) {
      add(end);
    }
  }
  add(body.length);
  return blocks;
}

export function displayReference(reference: string): string {
  return reference
    .replace(/^CAPÍTULO · /, "")
    .replace(/^Front matter(?= · |$)/, "Preliminares");
}
