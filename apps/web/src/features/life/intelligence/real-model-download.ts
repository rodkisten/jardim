// Immutable Hub metadata obtained by GitHub Actions; original E5 is MIT.
// The converter identifies the original model; no separate license is declared.
export const modelId = "Xenova/multilingual-e5-small";
export const modelRevision = "761b726dd34fb83930e26aab4e9ac3899aa1fa78";
const base = "https://huggingface.co/" + modelId + "/resolve/" + modelRevision + "/";
const files = new Map<string, Descriptor>([
  ["config.json", { bytes: 658, git: "4104f38273cc595fd9500fd243124e9f6cf383dc" }],
  ["tokenizer_config.json", { bytes: 443, git: "059214673d9d6d2ee319411e2ffec8c024b816d5" }],
  ["special_tokens_map.json", { bytes: 167, git: "e0b1d18ecd0ae4ff1d47bd297d910c0cf83e504b" }],
  ["tokenizer.json", { bytes: 17082730, sha: "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39" }],
  ["onnx/model_int8.onnx", { bytes: 118054593, sha: "4d24e2bc01a447951524466ef533e52944bf48509e6552810bcee1a2711cb02c" }],
]);

type Descriptor = {bytes: number; sha?: string; git?: string};

async function readExact(response: Response, bytes: number) {
  if (!response.ok || !response.body) throw new Error("Model download failed");
  const reader = response.body.getReader();
  const output = new Uint8Array(bytes);
  let offset = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      if (offset + value.length > bytes) throw new Error("Model size mismatch");
      output.set(value, offset);
      offset += value.length;
    }
    if (offset !== bytes) throw new Error("Model size mismatch");
    return output;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

async function verify(bytes: Uint8Array<ArrayBuffer>, file: Descriptor) {
  let input = bytes;
  if (!file.sha) {
    const header = new TextEncoder().encode("blob " + bytes.length + "\0");
    input = new Uint8Array(header.length + bytes.length);
    input.set(header);
    input.set(bytes, header.length);
  }
  const digest = await crypto.subtle.digest(file.sha ? "SHA-256" : "SHA-1", input);
  const hex = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
  if (hex !== (file.sha ?? file.git)) throw new Error("Model integrity mismatch");
}

// Only known immutable artifacts can be fetched, never query text or memory.
export function modelFetch(signal: AbortSignal): typeof fetch {
  return async (input, init) => {
    signal.throwIfAborted();
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const file = url.startsWith(base) ? files.get(url.slice(base.length)) : undefined;
    if (!file) return new Response(null, {status: 404});
    if (init?.method === "HEAD") return new Response(null, {headers: {"Content-Length": String(file.bytes)}});
    const response = await fetch(url, {signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store"});
    const data = await readExact(response, file.bytes);
    await verify(data, file);
    return new Response(data, {headers: {"Content-Length": String(file.bytes)}});
  };
}
