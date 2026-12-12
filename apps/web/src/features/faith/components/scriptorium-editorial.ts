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
        : (/^(?:(?:BOOK|CHAPTER|LECTURE|HOMILY|ORATION)\s+[\w-]+\.|(?:Introduction|Preface|Contents|Argument)\.?$)/i.test(
              value,
            ) &&
              value.length < 180) ||
            (/^(?:(?:Livro|Capítulo|Catequese|Lição Catequética|Discurso|Homilia)\s+(?:[IVXLCDM]+|\d+)(?:\b|[.])|(?:Pró-catequese|Prólogo|Prefácio|Introdução|Apêndice)\b)/i.test(
              value,
            ) &&
              value.length < 650)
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

export type Footnote = { number: string; text: string; ordinal: number };
export function collectFootnotes(
  units: { body: string; ordinal: number }[],
): Map<string, Footnote[]> {
  const result = new Map<string, Footnote[]>();
  for (const unit of units) {
    for (const block of editorialBlocks(unit.body)) {
      if (block.kind !== "note") continue;
      const value = unit.body.slice(block.start, block.end).trim();
      const match = /^\[(\d+)\]\s*([\s\S]+)/.exec(value);
      if (!match || !match[2]?.trim()) continue;
      const number = match[1]!;
      const notes = result.get(number) ?? [];
      notes.push({ number, text: match[2].trim(), ordinal: unit.ordinal });
      result.set(number, notes);
    }
  }
  return result;
}
/** Prefer the next definition, but never guess between duplicate definitions within one unit. */
export function resolveFootnote(
  notes: Map<string, Footnote[]> | undefined,
  number: string,
  ordinal: number,
) {
  const entries = notes?.get(number) ?? [];
  const next = entries.find((note) => note.ordinal >= ordinal);
  const candidate = next ?? entries.at(-1);
  if (
    !candidate ||
    entries.filter((note) => note.ordinal === candidate.ordinal).length !== 1
  )
    return undefined;
  return candidate;
}
