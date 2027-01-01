import { z } from "zod";
import { evidenceSchema } from "./foundation";
import type { ModelDescriptor, vectorOutputSchema } from "./model-registry";

export interface AsyncVectorProvider {
  readonly model: ModelDescriptor;
  load(signal: AbortSignal): Promise<void>;
  embed(
    text: string,
    signal: AbortSignal,
  ): Promise<z.infer<typeof vectorOutputSchema>>;
  dispose(): void;
}

export const runtimeCommandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status") }).strict(),
  z
    .object({
      action: z.literal("enable"),
      consent: z.literal("synthetic-only"),
      modelId: z.literal("life-synthetic-concepts"),
    })
    .strict(),
  z.object({ action: z.literal("submit"), evidence: evidenceSchema }).strict(),
  z.object({ action: z.literal("forget"), entryId: z.uuid() }).strict(),
  z.object({ action: z.literal("revoke") }).strict(),
]);

export type RuntimeCommand = z.infer<typeof runtimeCommandSchema>;
export type RuntimeState = "disabled" | "loading" | "ready" | "faulted";
