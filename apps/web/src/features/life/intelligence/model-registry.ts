import { z } from "zod";

export const modelDescriptorSchema = z
  .object({
    id: z.string().min(1).max(100),
    version: z.string().min(1).max(100),
    dimensions: z.number().int().positive().max(4096),
    runtime: z.literal("synthetic"),
    purpose: z.literal("test-only"),
    normalization: z.literal("l2"),
  })
  .strict();

export type ModelDescriptor = Readonly<z.infer<typeof modelDescriptorSchema>>;

export const vectorOutputSchema = z
  .object({
    modelId: z.string(),
    version: z.string(),
    values: z.array(z.number().finite()).max(4096),
  })
  .strict();

// Synchronous providers are safe only for deterministic synthetic work in
// this worker. Real async runtimes require their own cancellation protocol.
export interface LocalVectorProvider {
  readonly model: ModelDescriptor;
  embed(text: string): z.infer<typeof vectorOutputSchema>;
}

export const syntheticModel: ModelDescriptor = Object.freeze(
  modelDescriptorSchema.parse({
    id: "life-synthetic-concepts",
    version: "1",
    dimensions: 8,
    runtime: "synthetic",
    purpose: "test-only",
    normalization: "l2",
  }),
);

export function getLocalModel(id: string): ModelDescriptor | undefined {
  return id === syntheticModel.id ? syntheticModel : undefined;
}

export function validateVector(model: ModelDescriptor, input: unknown) {
  const vector = vectorOutputSchema.parse(input);
  if (
    vector.modelId !== model.id ||
    vector.version !== model.version ||
    vector.values.length !== model.dimensions
  ) {
    throw new Error("LIFE incompatible vector");
  }
  return vector.values;
}

// Closed, invented fixture vocabulary. This is NOT a language model.
const concepts = [
  ["viagem", "travel", "viaje", "voyage"],
  ["musica", "music", "musique", "cancion"],
  ["comida", "food", "nourriture"],
  ["familia", "family", "famille"],
  ["trilha", "hiking", "senderismo", "randonnee"],
  ["estudo", "study", "estudio", "etude"],
  ["trabalho", "work", "trabajo", "travail"],
  ["saude", "health", "salud", "sante"],
];

const slots = new Map(
  concepts.flatMap((words, index) =>
    words.map((word) => [word, index] as const),
  ),
);

export class SyntheticVectorProvider implements LocalVectorProvider {
  readonly model = syntheticModel;

  embed(text: string) {
    const values = Array<number>(this.model.dimensions).fill(0);
    const words =
      text
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu) ?? [];
    for (const word of words) {
      const slot = slots.get(word);
      if (slot !== undefined) values[slot] = 1;
    }
    return { modelId: this.model.id, version: this.model.version, values };
  }
}
