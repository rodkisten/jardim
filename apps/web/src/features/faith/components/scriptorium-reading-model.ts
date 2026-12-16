import { editorialBlocks, displayReference } from "./scriptorium-editorial";
import type { ReadingUnit } from "./scriptorium-source";

export function readingModel(unit: ReadingUnit) {
  return {
    id: unit.id,
    ordinal: unit.ordinal,
    reference: displayReference(unit.reference),
    blocks: editorialBlocks(unit.body).map(block => ({
      ...block,
      text: unit.body.slice(block.start, block.end),
    })),
  };
}
