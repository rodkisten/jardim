import { BlockId } from "@rodkisten/jardim-contracts/page-engine";

/** New identities are allocated once, then persisted with the block. */
export function newBlockId(): string {
  return BlockId.parse(crypto.randomUUID());
}

/** Legacy nodes lack IDs. The initial projection uses their original ordinal. */
export function legacyBlockId(index: number): string {
  if (!Number.isSafeInteger(index) || index < 0)
    throw new Error("Invalid block index");
  return BlockId.parse(`legacy:${index}`);
}

/** Duplicate legacy widget IDs get distinct page identities without changing their source. */
export function gardenBlockId(id: string, occurrence: number): string {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id))
    throw new Error("Invalid Garden identity");
  if (!Number.isSafeInteger(occurrence) || occurrence < 0)
    throw new Error("Invalid occurrence");
  return BlockId.parse(`garden:${id}:${occurrence}`);
}
