import { z } from "zod";
import { syntheticModel } from "./model-registry";

const digestSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const artifactDescriptorSchema = z
  .object({
    kind: z.enum(["onnx", "tokenizer"]),
    name: z.enum(["fixture-model.onnx", "fixture-tokenizer.json"]),
    bytes: z
      .number()
      .int()
      .positive()
      .max(64 * 1024),
    sha256: digestSchema,
  })
  .strict();

export const artifactManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    modelId: z.literal("life-synthetic-concepts"),
    modelVersion: z.literal("1"),
    content: z.literal("fixture-only-not-real-model"),
    provenance: z.literal("jardim-test-fixture"),
    artifacts: z.array(artifactDescriptorSchema).length(2),
  })
  .strict();

export type ArtifactDescriptor = z.infer<typeof artifactDescriptorSchema>;
export type ArtifactManifest = z.infer<typeof artifactManifestSchema>;

// Intentionally NOT valid ONNX/tokenizer binaries: only integrity fixtures.
export const fixtureManifest = artifactManifestSchema.parse({
  schemaVersion: 1,
  modelId: syntheticModel.id,
  modelVersion: syntheticModel.version,
  content: "fixture-only-not-real-model",
  provenance: "jardim-test-fixture",
  artifacts: [
    {
      kind: "onnx",
      name: "fixture-model.onnx",
      bytes: 5,
      sha256:
        "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
    },
    {
      kind: "tokenizer",
      name: "fixture-tokenizer.json",
      bytes: 5,
      sha256:
        "486ea46224d1bb4fb680f34f7c9ad96a8f24ec88be73ea8e5a6c65260e9cb8a7",
    },
  ],
});

const trustedManifest = JSON.stringify(fixtureManifest);
export function validateFixtureManifest(input: unknown): ArtifactManifest {
  const manifest = artifactManifestSchema.parse(input);
  if (JSON.stringify(manifest) !== trustedManifest) {
    throw new Error("LIFE artifact manifest not trusted");
  }
  return manifest;
}

export async function sha256Hex(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function verifyArtifact(
  descriptor: ArtifactDescriptor,
  bytes: Uint8Array,
) {
  if (bytes.byteLength !== descriptor.bytes)
    throw new Error("LIFE artifact size mismatch");
  if ((await sha256Hex(bytes)) !== descriptor.sha256)
    throw new Error("LIFE artifact integrity mismatch");
}
