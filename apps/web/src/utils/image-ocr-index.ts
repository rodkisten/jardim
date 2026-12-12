import Dexie, { type Table } from "dexie";

export type OcrMemory = { id: string; body: string; richDocument?: unknown };
export type OcrJob = {
  id: string;
  state: "pending" | "complete" | "unsupported" | "failed";
  attempts: number;
  nextAt: number;
  text?: string;
  origin?: "cloud" | "local";
  engine?: string;
  error?: string;
  lease?: string;
};

export class ImageOcrIndex extends Dexie {
  jobs!: Table<OcrJob, string>;
  constructor(name = "jardim-image-ocr-v1") {
    super(name);
    this.version(1).stores({ jobs: "id,state,[state+nextAt]" });
  }
}

export const imageOcrIndex = new ImageOcrIndex();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function imageReferences(memory: OcrMemory): string[] {
  const ids = new Set<string>();
  const add = (id: unknown) => {
    if (typeof id === "string" && uuid.test(id)) ids.add(id);
  };
  for (const match of memory.body.matchAll(
    /(?:\[anexo:([a-f0-9-]{36})\]|\]\(jardim-media:([a-f0-9-]{36})(?:\?[^)]*)?\))/gi,
  ))
    add(match[1] ?? match[2]);
  function visit(value: unknown, depth = 0) {
    if (depth > 32 || !value || typeof value !== "object") return;
    const node = value as {
      type?: unknown;
      attrs?: { id?: unknown };
      content?: unknown[];
    };
    if (node.type === "jardimMedia") add(node.attrs?.id);
    if (Array.isArray(node.content))
      node.content.forEach((child) => visit(child, depth + 1));
  }
  visit(memory.richDocument);
  return [...ids];
}

export function indexedMemoryText(
  memories: OcrMemory[],
  jobs: OcrJob[],
): Map<string, string> {
  const extracts = new Map(
    jobs
      .filter((job) => job.state === "complete" && job.text)
      .map((job) => [job.id, job.text!]),
  );
  return new Map(
    memories.map((memory) => [
      memory.id,
      imageReferences(memory)
        .map((id) => extracts.get(id) ?? "")
        .join(" "),
    ]),
  );
}

export const normalizeOcrText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ")
    .trim();

export async function reconcileOcrJobs(
  index: ImageOcrIndex,
  memories: OcrMemory[],
  localImageIds: string[] = [],
) {
  const ids = new Set([...memories.flatMap(imageReferences), ...localImageIds]);
  await index.transaction("rw", index.jobs, async () => {
    const existing = new Set(await index.jobs.toCollection().primaryKeys());
    // Only current memory references are searchable; remove orphaned derived text.
    await index.jobs.bulkDelete([...existing].filter((id) => !ids.has(id)));
    await index.jobs.bulkAdd(
      [...ids]
        .filter((id) => !existing.has(id))
        .map((id): OcrJob => ({
          id,
          state: "pending",
          attempts: 0,
          nextAt: 0,
        })),
    );
  });
}

export type OcrSource = Blob | "unsupported" | null;

export async function processOcrJob(
  index: ImageOcrIndex,
  source: (id: string) => Promise<OcrSource>,
  recognize: (blob: Blob) => Promise<string>,
  now = Date.now(),
): Promise<boolean> {
  const job = await index.transaction("rw", index.jobs, async () => {
    const busy = await index.jobs
      .where("state")
      .equals("pending")
      .filter((row) => !!row.lease && row.nextAt > now)
      .first();
    if (busy) return undefined;
    const due = await index.jobs
      .where("[state+nextAt]")
      .between(["pending", Dexie.minKey], ["pending", now], true, true)
      .first();
    if (!due) return undefined;
    // Atomic, expiring lease prevents duplicate recognition across tabs.
    const claimed = {
      ...due,
      lease: crypto.randomUUID(),
      nextAt: now + 300000,
    };
    await index.jobs.put(claimed);
    return claimed;
  });
  if (!job) return false;
  let result: OcrJob;
  try {
    const image = await source(job.id);
    if (image === "unsupported")
      result = { ...job, state: "unsupported", nextAt: 0 };
    else if (!image) {
      // Offline or not-yet-synced attachments do not spend the retry budget.
      result = { ...job, nextAt: now + 60000 };
    } else {
      result = {
        ...job,
        state: "complete",
        text: (await recognize(image)).trim().slice(0, 32000),
        origin: "local",
        engine: "tesseract",
        nextAt: 0,
      };
    }
  } catch (error) {
    const attempts = job.attempts + 1;
    result = {
      ...job,
      attempts,
      error: error instanceof Error ? error.message : String(error),
      state: attempts >= 3 ? "failed" : "pending",
      nextAt: now + 60000 * 2 ** attempts,
    };
  }
  await index.transaction("rw", index.jobs, async () => {
    // A deletion or expired, replaced lease must not resurrect a stale transcript.
    const current = await index.jobs.get(job.id);
    if (current?.lease === job.lease)
      await index.jobs.put({ ...result, lease: undefined });
  });
  return true;
}
