import { modelCandidates } from "./model-catalog";
import { detectRuntimeCapabilities } from "./runtime-capabilities";

export const selectedCandidate = modelCandidates.find(
  (candidate) => candidate.id === "intfloat/multilingual-e5-small",
)!;

// Source repository licenses are NOT licenses of the individual weight files.
export const runtimeOptions = [
  {
    id: "onnxruntime-web",
    preference: "primary",
    repository: "https://github.com/microsoft/onnxruntime",
    revision: "302ef4e87746cb62d068bb8fd6ba0e0418751ccd",
    repositoryLicense: "MIT",
    tradeoff: "Explicit session, tokenizer, tensors and artifact ownership",
  },
  {
    id: "transformers-js",
    preference: "alternative",
    repository: "https://github.com/huggingface/transformers.js",
    revision: "b29f6cbda02d484c65d5bd4c9603f8c5bbc16867",
    repositoryLicense: "Apache-2.0",
    tradeoff:
      "Higher-level preprocessing and pooling; defaults require offline audit",
  },
] as const;

export const realProviderPlan = Object.freeze({
  modelId: selectedCandidate.id,
  dimensions: 384,
  plannedQuantization: "int8",
  quantizationValidation: "pending-fp32-comparison",
  tensorLayout: "batch-sequence-hidden",
  tokenIdEncoding: "int64",
  attentionMaskEncoding: "int64",
  plannedBackend: "wasm",
  pooling: "masked-mean",
  normalization: "l2",
  maxTokens: 256,
  maxBatch: 1,
  sourceRevision: selectedCandidate.sourceRevision,
  artifactRevision: null,
  artifactLicense: "unverified",
  artifactSha256: null,
  activation: "blocked",
} as const);

// Admission ceiling, not a promise of device memory or actual artifact size.
export function realModelBudget(memoryGiB: number | null) {
  const high =
    memoryGiB !== null && Number.isFinite(memoryGiB) && memoryGiB >= 4;
  const mib = 1024 * 1024;
  return {
    downloadBytes: (high ? 160 : 64) * mib,
    workingBytes: (high ? 384 : 128) * mib,
    tokens: realProviderPlan.maxTokens,
    batch: realProviderPlan.maxBatch,
  };
}

export function fitsRealModelBudget(
  estimates: { downloadBytes: number; workingBytes: number },
  budget: ReturnType<typeof realModelBudget>,
) {
  const valid = (value: number, limit: number) =>
    Number.isSafeInteger(value) && value > 0 && value <= limit;
  return (
    valid(estimates.downloadBytes, budget.downloadBytes) &&
    valid(estimates.workingBytes, budget.workingBytes)
  );
}

export function realProviderReadiness() {
  const capabilities = detectRuntimeCapabilities();
  return {
    kind: "readiness" as const,
    candidate: selectedCandidate,
    plan: realProviderPlan,
    runtimes: runtimeOptions,
    capabilities,
    budget: realModelBudget(capabilities.memoryGiB),
    blockedReasons: [
      "artifact-license-unverified",
      "artifact-revision-unverified",
      "artifact-digests-unverified",
      "runtime-not-installed",
      "device-benchmark-not-run",
      "activation-not-authorized",
    ],
    criteria: {
      status: "draft-unmeasured",
      minRecallAt3: 0.85,
      minMrr: 0.75,
      maxNegativeFalsePositiveRate: 0.1,
      maxInt8RecallLoss: 0.05,
      maxP95Ms: 1000,
      requireMeasuredPeakMemory: true,
    },
    fallback: "lexical" as const,
  };
}
