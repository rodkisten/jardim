import Dexie, { type EntityTable } from "dexie";

// Immutable Hub metadata obtained by GitHub Actions; original E5 is MIT.
// The converter identifies the original model; no separate license is declared.
export const modelId = "Xenova/multilingual-e5-small";
export const modelRevision = "761b726dd34fb83930e26aab4e9ac3899aa1fa78";
const base =
  "https://huggingface.co/" + modelId + "/resolve/" + modelRevision + "/";
const files = new Map<string, Descriptor>([
  [
    "tokenizer_config.json",
    { bytes: 443, git: "059214673d9d6d2ee319411e2ffec8c024b816d5" },
  ],
  [
    "tokenizer.json",
    {
      bytes: 17082730,
      sha: "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39",
    },
  ],
  [
    "onnx/model_int8.onnx",
    {
      bytes: 118054593,
      sha: "4d24e2bc01a447951524466ef533e52944bf48509e6552810bcee1a2711cb02c",
    },
  ],
]);

type Descriptor = { bytes: number; sha?: string; git?: string };

export const modelCacheName = "jardim-life-model-" + modelRevision;
export const modelBytes = [...files.values()].reduce(
  (sum, file) => sum + file.bytes,
  0,
);
export type ArtifactProgress = (
  name: string,
  loaded: number,
  source: "cache" | "network",
) => void;

const chunkBytes = 4 * 1024 * 1024;
type ModelChunk = { id: string; data: Uint8Array };

class ModelDB extends Dexie {
  chunks!: EntityTable<ModelChunk, "id">;

  constructor() {
    super(modelCacheName);
    this.version(1).stores({ chunks: "id" });
  }
}

let database: ModelDB | undefined;
function modelDB() {
  return (database ??= new ModelDB());
}

function chunkKeys(name: string, bytes: number) {
  return Array.from(
    { length: Math.ceil(bytes / chunkBytes) },
    (_, index) => name + ":" + index,
  );
}

async function readCached(
  name: string,
  bytes: number,
  progress: (loaded: number) => void,
) {
  const db = modelDB();
  let output: Uint8Array<ArrayBuffer> | undefined;
  let offset = 0;
  for (const id of chunkKeys(name, bytes)) {
    const chunk = await db.chunks.get(id);
    if (
      !chunk ||
      !(chunk.data instanceof Uint8Array) ||
      chunk.data.length !== Math.min(chunkBytes, bytes - offset)
    )
      return undefined;
    output ??= new Uint8Array(bytes);
    output.set(chunk.data, offset);
    offset += chunk.data.length;
    progress(offset);
  }
  return output;
}

async function storeCached(name: string, bytes: Uint8Array) {
  const db = modelDB();
  await db.transaction("rw", db.chunks, async () => {
    for (const [index, id] of chunkKeys(name, bytes.length).entries()) {
      await db.chunks.put({
        id,
        data: bytes.slice(index * chunkBytes, (index + 1) * chunkBytes),
      });
    }
  });
}

export async function clearModelCache() {
  await modelDB().chunks.clear();
  // Remove any cache from the initial Cache Storage implementation.
  await globalThis.caches?.delete(modelCacheName).catch(() => {});
}

export async function modelCacheCount() {
  return modelDB().chunks.count();
}

async function readExact(
  response: Response,
  bytes: number,
  progress: (loaded: number) => void,
) {
  if (!response.ok || !response.body) throw new Error("Model download failed");
  const reader = response.body.getReader();
  const output = new Uint8Array(bytes);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > bytes) throw new Error("Model size mismatch");
      output.set(value, offset);
      offset += value.length;
      progress(offset);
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
  const digest = await crypto.subtle.digest(
    file.sha ? "SHA-256" : "SHA-1",
    input,
  );
  const hex = Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  if (hex !== (file.sha ?? file.git))
    throw new Error("Model integrity mismatch");
}

// Cache only public, pinned artifacts; verify every read before using bytes.
export async function downloadModelArtifact(
  name: string,
  signal: AbortSignal,
  progress: ArtifactProgress = () => {},
) {
  signal.throwIfAborted();
  const file = files.get(name);
  if (!file) throw new Error("Unknown model artifact");
  const url = base + name;
  try {
    const data = await readCached(name, file.bytes, (loaded) =>
      progress(name, loaded, "cache"),
    );
    if (data) {
      await verify(data, file);
      signal.throwIfAborted();
      return data;
    }
  } catch {
    signal.throwIfAborted();
    await modelDB().chunks
      .bulkDelete(chunkKeys(name, file.bytes))
      .catch(() => {});
  }
  progress(name, 0, "network");
  const response = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  const data = await readExact(response, file.bytes, (loaded) =>
    progress(name, loaded, "network"),
  );
  await verify(data, file);
  signal.throwIfAborted();
  // Safari may evict storage or deny quota. The verified model is still usable.
  await storeCached(name, data).catch(() => {});
  signal.throwIfAborted();
  return data;
}
