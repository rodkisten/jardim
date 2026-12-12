import { BlockInstance } from "@rodkisten/jardim-contracts/page-engine";
import { parseGardenBlock } from "../../garden-ui/schema";

export const GARDEN_SOURCE_TYPE = "garden.source";

export function legacyGardenIdentity(source: string): string | undefined {
  try {
    const raw: unknown = JSON.parse(source);
    if (raw && typeof raw === "object" && "id" in raw) {
      const id = raw.id;
      if (typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id)) return id;
    }
  } catch {
    // Invalid and future sources are still preserved verbatim.
  }
  return undefined;
}

export function gardenSourceToBlock(source: string, id: string): BlockInstance {
  return BlockInstance.parse({
    id,
    type: GARDEN_SOURCE_TYPE,
    version: 1,
    props: { source },
  });
}

export function blockToGardenSource(block: BlockInstance): string {
  if (
    block.type !== GARDEN_SOURCE_TYPE ||
    block.version !== 1 ||
    typeof block.props.source !== "string" ||
    Object.keys(block.props).length !== 1 ||
    block.children !== undefined ||
    block.layout !== undefined
  ) {
    throw new Error("Block cannot be represented as a Garden source");
  }
  return block.props.source;
}

/** Validation is advisory; normalized values must never replace original source. */
export function inspectGardenSource(source: string) {
  return parseGardenBlock(source);
}
