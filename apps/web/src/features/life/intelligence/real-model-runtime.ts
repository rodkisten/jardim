import { Tokenizer } from "@huggingface/tokenizers";
import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import wasmFactoryUrl from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import {
  formatE5Input,
  poolE5HiddenStates,
  tokenizedInputSchema,
  type RealEmbeddingInput,
} from "./real-embedding-contract";
import {
  downloadModelArtifact,
  type ArtifactProgress,
} from "./real-model-download";

export async function loadRealModel(
  signal: AbortSignal,
  progress?: ArtifactProgress,
) {
  const decoder = new TextDecoder();
  const config = JSON.parse(
    decoder.decode(
      await downloadModelArtifact("tokenizer_config.json", signal, progress),
    ),
  );
  const tokenizer = new Tokenizer(
    JSON.parse(
      decoder.decode(
        await downloadModelArtifact("tokenizer.json", signal, progress),
      ),
    ),
    config,
  );
  env.wasm.numThreads = 1;
  env.wasm.proxy = false;
  env.wasm.wasmPaths = { wasm: wasmUrl, mjs: wasmFactoryUrl };
  const model = await InferenceSession.create(
    await downloadModelArtifact("onnx/model_int8.onnx", signal, progress),
    {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "basic",
    },
  );
  signal.throwIfAborted();
  return {
    async embed(input: RealEmbeddingInput) {
      signal.throwIfAborted();
      const encoded = tokenizer.encode(formatE5Input(input), {
        truncation: true,
        max_length: 256,
      });
      const tokens = tokenizedInputSchema.parse({
        inputIds: encoded.ids,
        attentionMask: encoded.attention_mask,
      });
      const tensor = (values: number[]) =>
        new Tensor(
          "int64",
          BigInt64Array.from(values, (value) => BigInt(value)),
          [1, values.length],
        );
      const feeds: Record<string, Tensor> = {
        input_ids: tensor(tokens.inputIds),
        attention_mask: tensor(tokens.attentionMask),
      };
      if (model.inputNames.includes("token_type_ids"))
        feeds.token_type_ids = tensor(tokens.inputIds.map(() => 0));
      const output = await model.run(feeds);
      const hidden = output.last_hidden_state;
      if (
        !hidden ||
        hidden.dims.length !== 3 ||
        hidden.dims[0] !== 1 ||
        hidden.dims[1] !== tokens.inputIds.length ||
        hidden.dims[2] !== 384
      )
        throw new Error("Model output shape mismatch");
      const values = Array.from(
        hidden.data as ArrayLike<number | bigint>,
        Number,
      );
      const rows = tokens.inputIds.map((_, i) =>
        values.slice(i * 384, (i + 1) * 384),
      );
      signal.throwIfAborted();
      return poolE5HiddenStates(rows, tokens);
    },
    dispose: () => model.release(),
  };
}
