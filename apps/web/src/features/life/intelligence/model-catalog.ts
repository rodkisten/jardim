import { z } from "zod";

const candidateSchema = z
  .object({
    id: z.string().min(1),
    languages: z.literal("multilingual"),
    expectedDimensions: z.number().int().positive(),
    repository: z.string().url(),
    sourceRevision: z.string().regex(/^[a-f0-9]{40}$/),
    repositoryLicense: z.enum(["MIT", "Apache-2.0"]),
    artifactLicense: z.literal("unverified"),
    artifactRevision: z.null(),
    acquisition: z.literal("blocked"),
  })
  .strict();

export type ModelCandidate = z.infer<typeof candidateSchema>;

// Repository licenses and revisions describe source code, not model weights.
export const modelCandidates: readonly Readonly<ModelCandidate>[] =
  Object.freeze(
    [
      {
        id: "intfloat/multilingual-e5-small",
        languages: "multilingual",
        expectedDimensions: 384,
        repository: "https://github.com/microsoft/unilm",
        sourceRevision: "0ad33e0acf97e7228e48be23d7a57882f7dc698a",
        repositoryLicense: "MIT",
        artifactLicense: "unverified",
        artifactRevision: null,
        acquisition: "blocked",
      },
      {
        id: "BAAI/bge-m3",
        languages: "multilingual",
        expectedDimensions: 1024,
        repository: "https://github.com/FlagOpen/FlagEmbedding",
        sourceRevision: "897baa67c0ffddbfccf4e6776ff55310d67809d4",
        repositoryLicense: "MIT",
        artifactLicense: "unverified",
        artifactRevision: null,
        acquisition: "blocked",
      },
      {
        id: "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
        languages: "multilingual",
        expectedDimensions: 384,
        repository: "https://github.com/huggingface/sentence-transformers",
        sourceRevision: "a664e91a001764b7ec2e9cc5fe90d0f3d7a4c0ea",
        repositoryLicense: "Apache-2.0",
        artifactLicense: "unverified",
        artifactRevision: null,
        acquisition: "blocked",
      },
    ].map((candidate) => Object.freeze(candidateSchema.parse(candidate))),
  );
