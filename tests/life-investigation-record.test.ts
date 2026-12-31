import { describe, expect, it } from "vitest";
import { entrySchema, investigationSchema } from "../packages/contracts/src/life";
import { validLifeMutation } from "../apps/api/src/life-sync-contract";
const id = "00000000-0000-4000-8000-000000000001";
const source = "00000000-0000-4000-8000-000000000002";
const record = {
  sourceIds: [source], candidateId: source, view: "notebook", query: "",
  filters: { kind: "all", quality: "all", contextId: "", relation: "all", from: "", to: "" },
  question: "Sintético", notes: "Observação", hypothesis: "Possibilidade", review: "needs-evidence", reviewedAt: 1, updatedAt: 1,
};
const entry = { id, kind: "event", original: "Registro fictício", title: "", narrative: "", contextIds: [],
  temporal: { precision: "unknown", value: "", end: "", approximate: false }, createdAt: 1, updatedAt: 1 };
describe("LIFE investigation wire contract", () => {
  it("keeps existing entries compatible and retains the notebook through the existing collection", () => {
    expect(entrySchema.parse(entry).investigation).toBeUndefined();
    const payload = entrySchema.parse({ ...entry, investigation: record });
    expect(payload.investigation).toEqual(record);
    expect(validLifeMutation({ collection: "life_entries", mutationId: source, id, deleted: false, payload })).toBe(true);
  });
  it("rejects invalid review, duplicate sources and a foreign candidate", () => {
    expect(investigationSchema.safeParse({ ...record, reviewedAt: null }).success).toBe(false);
    expect(investigationSchema.safeParse({ ...record, sourceIds: [source, source] }).success).toBe(false);
    expect(investigationSchema.safeParse({ ...record, candidateId: id }).success).toBe(false);
    expect(entrySchema.safeParse({ ...entry, investigation: { ...record, sourceIds: [id], candidateId: id } }).success).toBe(false);
  });
});
