import { BlockInstance } from "@rodkisten/jardim-contracts/page-engine";
import type { z } from "zod";

export type BlockDefinition = {
  type: string;
  version: number;
  label: string;
  insertable: boolean;
  props: z.ZodType;
};

export type BlockResolution =
  | { status: "known"; definition: BlockDefinition; block: BlockInstance }
  | { status: "unknown" | "unsupported-version" | "invalid-props"; block: BlockInstance };

/** Resolve without normalizing or discarding persisted payloads. */
export function createBlockRegistry(definitions: readonly BlockDefinition[]) {
  const entries = new Map<string, Map<number, BlockDefinition>>();
  for (const definition of definitions) {
    const { type, version } = definition;
    if (!/^[a-z][a-z0-9.-]{0,79}$/.test(type) || !Number.isSafeInteger(version) || version < 1) {
      throw new Error("Invalid block definition");
    }
    const versions = entries.get(type) ?? new Map<number, BlockDefinition>();
    if (versions.has(version)) throw new Error("Duplicate block definition");
    versions.set(version, Object.freeze({ ...definition }));
    entries.set(type, versions);
  }

  function resolve(input: BlockInstance): BlockResolution {
    const block = BlockInstance.parse(input);
    const versions = entries.get(block.type);
    if (!versions) return { status: "unknown", block };
    const definition = versions.get(block.version);
    if (!definition) return { status: "unsupported-version", block };
    if (!definition.props.safeParse(block.props).success) {
      return { status: "invalid-props", block };
    }
    return { status: "known", definition, block };
  }

  return {
    resolve,
    list: () => Array.from(entries.values(), (versions) =>
      [...versions.values()].sort((a, b) => b.version - a.version)[0],
    ),
  };
}
