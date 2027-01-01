import { z } from "zod";

export const evidenceSchema = z
  .object({
    entryId: z.uuid(),
    fingerprint: z.string().regex(/^v1:[0-9a-f]{16}$/),
    source: z.enum([
      "title",
      "original",
      "narrative",
      "document",
      "context",
      "date",
    ]),
    path: z.string().max(200),
    offset: z.number().int().nonnegative(),
    text: z.string().min(1).max(800),
  })
  .strict();

export type Evidence = z.infer<typeof evidenceSchema>;

export const searchQuerySchema = z
  .object({
    text: z.string().trim().max(300),
    limit: z.number().int().positive().max(10000).default(100),
    anchorId: z.uuid().optional(),
    mode: z.enum(["lexical", "synthetic-hybrid"]).optional(),
  })
  .strict();

export const embeddingSchema = z
  .object({
    provider: z.literal("fake"),
    values: z.array(z.number().finite()).length(8),
  })
  .strict();

export interface EmbeddingProvider {
  readonly id: string;
  embed(
    text: string,
    signal?: AbortSignal,
  ): Promise<{
    provider: string;
    values: number[];
  }>;
}

export interface LanguageProvider {
  readonly id: string;
  generate(
    evidence: readonly Evidence[],
    signal?: AbortSignal,
  ): Promise<string>;
}

// Deterministic test doubles, never registered as production inference.
export class FakeEmbeddingProvider implements EmbeddingProvider {
  readonly id = "fake";

  async embed(text: string, signal?: AbortSignal) {
    signal?.throwIfAborted();
    const values = Array<number>(8).fill(0);
    for (const [index, char] of Array.from(text).entries()) {
      const slot = index % values.length;
      values[slot] += (char.codePointAt(0) ?? 0) / 65535;
    }
    return embeddingSchema.parse({ provider: this.id, values });
  }
}

export class FakeLanguageProvider implements LanguageProvider {
  readonly id = "fake";

  async generate(evidence: readonly Evidence[], signal?: AbortSignal) {
    signal?.throwIfAborted();
    return evidence.map((item) => evidenceSchema.parse(item).text).join("\n");
  }
}

// A cache identity, not a security hash or proof of integrity. The index also
// compares the exact projected signature so a hash collision cannot keep stale text.
export function fingerprint(value: string): string {
  let left = 2166136261;
  let right = 5381;
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    left = Math.imul(left ^ code, 16777619);
    right = Math.imul(right, 33) ^ code;
  }
  return (
    "v1:" +
    [left, right]
      .map((part) => (part >>> 0).toString(16).padStart(8, "0"))
      .join("")
  );
}
