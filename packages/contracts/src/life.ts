import { z } from "zod";
import { RichDocument } from "./index";

export const precisionSchema = z.enum([
  "day",
  "month",
  "year",
  "range",
  "unknown",
]);
export type Precision = z.infer<typeof precisionSchema>;

function validDay(value: string) {
  return z.iso.date().safeParse(value).success;
}

export const temporalSchema = z
  .object({
    precision: precisionSchema,
    value: z.string().max(10),
    end: z.string().max(10),
    approximate: z.boolean(),
  })
  .refine((date) => {
    switch (date.precision) {
      case "unknown":
        return date.value === "" && date.end === "";
      case "day":
        return validDay(date.value) && date.end === "";
      case "month":
        return /^\d{4}-(0[1-9]|1[0-2])$/.test(date.value) && date.end === "";
      case "year":
        return /^[1-9]\d{3}$/.test(date.value) && date.end === "";
      case "range":
        return (
          validDay(date.value) && validDay(date.end) && date.value <= date.end
        );
    }
  }, "Data inválida");

export type LifeTemporal = z.infer<typeof temporalSchema>;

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

// The investigation belongs to its reference entry. Optional for older records;
// Neon stores the existing life_entries JSON payload without a new collection.
export const investigationFiltersSchema = z.object({
  kind: z.enum(["all", "seed", "event"]),
  quality: z.enum(["all", "day", "period", "approximate", "unknown"]),
  contextId: z.union([z.literal(""), z.uuid()]),
  relation: z.enum(["all", "shared", "overlap", "unrelated"]),
  from: z.union([z.literal(""), z.iso.date()]),
  to: z.union([z.literal(""), z.iso.date()]),
});

export const investigationSchema = z.object({
  sourceIds: z.array(z.uuid()).max(7).refine((ids) => new Set(ids).size === ids.length),
  candidateId: z.union([z.literal(""), z.uuid()]),
  view: z.enum(["clues", "compare", "chronology", "notebook"]),
  query: z.string().max(300),
  filters: investigationFiltersSchema,
  question: z.string().max(500),
  notes: z.string().max(3000),
  hypothesis: z.string().max(1500),
  review: z.enum(["open", "needs-evidence", "dismissed", "plausible"]),
  reviewedAt: z.number().int().nonnegative().nullable(),
  updatedAt: z.number().int().nonnegative(),
}).refine((record) => !record.candidateId || record.sourceIds.includes(record.candidateId))
  .refine((record) => record.review === "open" ? record.reviewedAt === null : Boolean(record.hypothesis.trim()) && record.reviewedAt !== null);

export type LifeInvestigationRecord = z.infer<typeof investigationSchema>;

export const entrySchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["seed", "event"]),
  original: z.string().trim().min(1).max(20000),
  title: z.string().trim().max(200),
  narrative: z.string().trim().max(20000),
  document: RichDocument.nullable().optional(),
  temporal: temporalSchema,
  contextIds: z.array(z.string().uuid()).default([]),
  investigation: investigationSchema.optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
}).refine((entry) => !entry.investigation?.sourceIds.includes(entry.id), "A referência não pode ser uma fonte comparada");
export type LifeEntry = z.input<typeof entrySchema>;

export const lifeAssetKind = z.enum(["image", "video", "audio", "document"]);

export const lifeAssetMetadata = z.object({
  id: z.uuid(),
  entryId: z.uuid(),
  kind: lifeAssetKind,
  name: z.string().min(1).max(1024),
  mime: z.string().min(1).max(255),
  size: z
    .number()
    .int()
    .positive()
    .max(50 * 1024 * 1024),
  modifiedAt: z.number().int().nonnegative(),
  createdAt: z.number().int().nonnegative(),
  originalName: z.string().max(1024).optional(),
  sha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  originalSha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  originalSize: z
    .number()
    .int()
    .positive()
    .max(50 * 1024 * 1024)
    .optional(),
  originalMime: z.string().min(1).max(255).optional(),
});

export type LifeAssetMetadata = z.infer<typeof lifeAssetMetadata>;
