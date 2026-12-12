import { z } from "zod";
import { createBlockRegistry } from "./registry";

const legacyProps = z.object({ node: z.json() }).strict();

/** Legacy definitions are deliberately excluded from the insertion menu. */
export const pageBlockRegistry = createBlockRegistry([
  { type: "legacy.rich-node", version: 1, label: "Rich text", insertable: false, props: legacyProps },
  { type: "garden.rich-node", version: 1, label: "Garden widget", insertable: false, props: legacyProps },
  { type: "garden.source", version: 1, label: "Garden source", insertable: false, props: z.object({ source: z.string() }).strict() },
]);
