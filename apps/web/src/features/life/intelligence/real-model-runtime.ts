import { AutoModel, AutoTokenizer, env, Tensor } from "@huggingface/transformers";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import wasmFactoryUrl from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import { formatE5Input, poolE5HiddenStates, tokenizedInputSchema, type RealEmbeddingInput } from "./real-embedding-contract";
import { modelFetch, modelId, modelRevision } from "./real-model-download";

export async function loadRealModel(signal: AbortSignal) {
  // This module runs in its own dedicated Worker; no model or memory data is persisted.
  env.allowLocalModels = false;
  env.allowRemoteModels = true;
  env.useBrowserCache = false;
  env.useFSCache = false;
  env.useCustomCache = false;
  env.fetch = modelFetch(signal);
  const wasm = env.backends.onnx?.wasm;
  if (!wasm) throw new Error("WASM unavailable");
  wasm.numThreads = 1;
  wasm.proxy = false;
  wasm.wasmPaths = { wasm: wasmUrl, mjs: wasmFactoryUrl };
  const tokenizer = await AutoTokenizer.from_pretrained(modelId, { revision: modelRevision });
  const model = await AutoModel.from_pretrained(modelId, {
    revision: modelRevision,
    device: "wasm",
    dtype: "int8",
  });
  env.allowRemoteModels = false;
  env.fetch = async () => { throw new Error("Model already loaded; network disabled"); };
  signal.throwIfAborted();
  return {
    async embed(input: RealEmbeddingInput) {
      signal.throwIfAborted();
      const inputs = tokenizer(formatE5Input(input), { truncation: true, max_length: 256, padding: false });
      const ids = inputs.input_ids;
      const mask = inputs.attention_mask;
      if (!ids || !mask) throw new Error("Model tokenizer shape mismatch");
      const tokens = tokenizedInputSchema.parse({
        inputIds: Array.from(ids.data as ArrayLike<number | bigint>, Number),
        attentionMask: Array.from(mask.data as ArrayLike<number | bigint>, Number),
      });
      const output = await model(inputs);
      const hidden = output.last_hidden_state;
      if (!(hidden instanceof Tensor)) throw new Error("Model output missing");
      const values = Array.from(hidden.data as ArrayLike<number | bigint>, Number);
      const rows = tokens.inputIds.map((_, i) => values.slice(i * 384, (i + 1) * 384));
      signal.throwIfAborted();
      return poolE5HiddenStates(rows, tokens);
    },
    dispose: () => model.dispose(),
  };
}
