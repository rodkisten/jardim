import { z } from "zod";
import { temporalSchema } from "./temporal";

const base = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  temporal: temporalSchema,
});

export const contextSchema = z.discriminatedUnion("kind", [
  base.extend({ kind: z.literal("person") }),
  base.extend({ kind: z.literal("chapter") }),
  base.extend({
    kind: z.literal("relationship"),
    personId: z.string().uuid(),
  }),
]);

export type LifeContext = z.infer<typeof contextSchema>;
export type ContextKind = LifeContext["kind"];

export const contextLabels = {
  person: "Pessoa",
  chapter: "Capítulo",
  relationship: "Relacionamento",
} as const;
