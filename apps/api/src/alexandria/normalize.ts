export type SourceBlock = {
  reference?: string;
  text: string;
  sourcePage?: number;
};

export type ReadingUnit = {
  reference: string;
  ordinal: number;
  body: string;
  sourcePage?: number;
};

/** Preserve text offsets and reject oversized blocks rather than silently truncate. */
export function normalizeBlocks(blocks: Iterable<SourceBlock>): ReadingUnit[] {
  const units: ReadingUnit[] = [];
  for (const block of blocks) {
    const body = block.text.replace(/\r\n?/g, "\n").normalize("NFC").trim();
    if (!body) continue;
    const ordinal = units.length;
    const reference = block.reference?.trim() || String(ordinal + 1);
    if (body.length > 32000 || reference.length > 256) {
      throw new Error("Reading unit exceeds Scriptorium limits");
    }
    if (
      block.sourcePage !== undefined &&
      (!Number.isSafeInteger(block.sourcePage) || block.sourcePage < 1)
    ) {
      throw new Error("Invalid source page");
    }
    units.push({ reference, ordinal, body, sourcePage: block.sourcePage });
  }
  return units;
}

/** Match the existing Scriptorium import API batch limit. */
export function* unitBatches(units: readonly ReadingUnit[]) {
  for (let offset = 0; offset < units.length; offset += 50) {
    yield units.slice(offset, offset + 50);
  }
}
