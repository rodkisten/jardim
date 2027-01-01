import { z } from "zod";
import { normalizeL2 } from "./vector-engine";
import { realProviderPlan } from "./real-provider-plan";

export const realEmbeddingInputSchema = z
  .object({
    purpose: z.enum(["query", "passage"]),
    text: z.string().trim().min(1).max(800),
  })
  .strict();

export type RealEmbeddingInput = z.infer<typeof realEmbeddingInputSchema>;

// E5 distinguishes search queries and indexed passages, even in other languages.
export function formatE5Input(input: unknown) {
  const parsed = realEmbeddingInputSchema.parse(input);
  return parsed.purpose + ": " + parsed.text;
}

export const tokenizedInputSchema = z
  .object({
    inputIds: z
      .array(z.number().int().nonnegative().max(2147483647))
      .min(1)
      .max(realProviderPlan.maxTokens),
    attentionMask: z
      .array(z.union([z.literal(0), z.literal(1)]))
      .min(1)
      .max(realProviderPlan.maxTokens),
  })
  .strict()
  .refine(
    (input) =>
      input.inputIds.length === input.attentionMask.length &&
      input.attentionMask.some((value) => value === 1),
    "LIFE invalid token shape or empty attention",
  );

export type TokenizedInput = z.infer<typeof tokenizedInputSchema>;

export interface PlannedTokenizer {
  encode(text: string, signal: AbortSignal): Promise<TokenizedInput>;
}

// Reference masked mean pooling for a single sequence, then L2 normalization.
// Real runtime tensor layout and quantized graph compatibility remain unverified.
export function poolE5HiddenStates(
  rows: readonly (readonly number[])[],
  tokens: TokenizedInput,
) {
  const { attentionMask } = tokenizedInputSchema.parse(tokens);
  if (rows.length !== attentionMask.length)
    throw new Error("LIFE tensor sequence mismatch");
  const dimensions = realProviderPlan.dimensions;
  const count = attentionMask.reduce<number>((sum, bit) => sum + bit, 0);
  const mean = Array<number>(dimensions).fill(0);
  for (const [index, row] of rows.entries()) {
    if (row.length !== dimensions || !row.every(Number.isFinite)) {
      throw new Error("LIFE tensor dimension or value mismatch");
    }
    if (!attentionMask[index]) continue;
    for (let channel = 0; channel < dimensions; channel++) {
      mean[channel] = mean[channel]! + row[channel]! / count;
    }
  }
  if (!mean.some(Boolean)) throw new Error("LIFE empty pooled vector");
  return normalizeL2(mean);
}

export interface PlannedRealEmbeddingProvider {
  readonly plan: typeof realProviderPlan;
  load(signal: AbortSignal): Promise<void>;
  embed(input: RealEmbeddingInput, signal: AbortSignal): Promise<number[]>;
  dispose(): void;
}

// The production registry deliberately remains synthetic-only.
export class DisabledRealEmbeddingAdapter implements PlannedRealEmbeddingProvider {
  readonly plan = realProviderPlan;

  async load(signal: AbortSignal): Promise<never> {
    signal.throwIfAborted();
    throw new Error("LIFE real provider blocked");
  }

  async embed(_input: RealEmbeddingInput, signal: AbortSignal): Promise<never> {
    signal.throwIfAborted();
    throw new Error("LIFE real provider blocked");
  }

  dispose() {
    // No runtime allocations are possible in this phase.
  }
}
