import { inspectArchive, extractEntry } from "./archive";
import { PlaybackIdentity } from "./identity";
import { culturalStaging, stageBatch, discardSession } from "./staging";
import type { CulturalPlay } from "./parsers";

type WorkerResult =
  | { id: string; type: "batch"; records: CulturalPlay[] }
  | {
      id: string;
      type: "complete";
      accepted: number;
      rejected: number;
      skipped: number;
      profiles: string[];
    }
  | { id: string; type: "error"; message: string };

export type ImportProgress = {
  entries: number;
  completed: number;
  staged: number;
  profiles: string[];
};

export async function stageArchive(
  file: File,
  options: {
    profiles?: string[];
    signal: AbortSignal;
    onProgress: (progress: ImportProgress) => void;
  },
): Promise<string> {
  const { signal, profiles, onProgress } = options;
  signal.throwIfAborted();
  const entries = await inspectArchive(file);
  if (!entries.length) throw new Error("No supported history entries");
  const sessionId = crypto.randomUUID();
  const identity = new PlaybackIdentity();
  const discovered = new Set<string>();
  const progress: ImportProgress = {
    entries: entries.length,
    completed: 0,
    staged: 0,
    profiles: [],
  };
  await culturalStaging.sessions.add({
    id: sessionId,
    status: "staging",
    updatedAt: Date.now(),
  });
  try {
    for (const entry of entries) {
      signal.throwIfAborted();
      const blob = await extractEntry(file, entry);
      signal.throwIfAborted();
      await new Promise<void>((resolve, reject) => {
        const worker = new Worker(
          new URL("./import.worker.ts", import.meta.url),
          {
            type: "module",
          },
        );
        let writes = Promise.resolve();
        let settled = false;
        const finish = (error?: unknown) => {
          if (settled) return;
          settled = true;
          worker.terminate();
          signal.removeEventListener("abort", abort);
          void writes.then(() => (error ? reject(error) : resolve()), reject);
        };
        const abort = () =>
          finish(signal.reason ?? new DOMException("Cancelled", "AbortError"));
        signal.addEventListener("abort", abort, { once: true });
        worker.onerror = () => finish(new Error("Import worker failed"));
        worker.onmessage = ({ data }: MessageEvent<WorkerResult>) => {
          if (settled || data.id !== sessionId) return;
          if (data.type === "batch") {
            const records = data.records.map((play) => ({
              ...play,
              id: identity.next(play),
            }));
            writes = writes.then(async () => {
              signal.throwIfAborted();
              await stageBatch(sessionId, records);
              progress.staged += records.length;
              onProgress({ ...progress });
            });
            void writes.catch(finish);
          } else if (data.type === "complete") {
            data.profiles.forEach((profile) => discovered.add(profile));
            finish();
          } else finish(new Error(data.message));
        };
        if (signal.aborted) abort();
        else
          worker.postMessage({
            id: sessionId,
            path: entry.path,
            file: blob,
            profiles,
          });
      });
      progress.completed++;
      progress.profiles = [...discovered];
      onProgress({ ...progress });
    }
    signal.throwIfAborted();
    await culturalStaging.sessions.update(sessionId, {
      status: "ready",
      updatedAt: Date.now(),
    });
    return sessionId;
  } catch (error) {
    await discardSession(sessionId);
    throw error;
  }
}
