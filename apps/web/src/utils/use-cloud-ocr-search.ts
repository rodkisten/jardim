import { useEffect, useMemo, useState } from "react";
import { imageReferences, type OcrMemory } from "./image-ocr-index";

type Hit = { mediaId: string; snippet: string };
export type AudioSearchHit = Hit & {
  kind: "audio";
  segmentId: number;
  startMs: number;
  endMs: number;
  rankScore: number;
};
export type MemoryAudioHit = AudioSearchHit & { memoryId: string };

export function validAudioHit(hit: Record<string, unknown>): boolean {
  return typeof hit.mediaId === "string" &&
    Number.isSafeInteger(hit.segmentId) &&
    typeof hit.startMs === "number" &&
    Number.isSafeInteger(hit.startMs) &&
    hit.startMs >= 0 &&
    typeof hit.endMs === "number" &&
    Number.isSafeInteger(hit.endMs) &&
    hit.endMs >= hit.startMs;
}
export type LibrarySearchHit = {
  kind: "library";
  source: "alexandria" | "bible";
  ordinal: number;
  bible?: { book: string; chapter: number; verse: number };
  unitId: number;
  workId: string;
  editionId: string;
  title: string;
  reference: string;
  snippet: string;
  rankScore: number;
};
type SearchHit =
  | ((
      | ({ kind: "image" } & Hit)
      | { kind: "publication"; memoryId: string; snippet: string }
    ) & { rankScore: number })
  | LibrarySearchHit
  | AudioSearchHit;
type Result = {
  query: string;
  hits: SearchHit[];
  libraryUnavailable?: boolean;
  audioUnavailable?: boolean;
};

/** Debounced, abortable FTS search; associate only currently referenced attachments. */
export function useCloudOcrSearch(memories: OcrMemory[], query: string) {
  const term = query.trim();
  const [result, setResult] = useState<Result>();
  useEffect(() => {
    setResult(undefined);
    if (!term) return;
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const cancel = () => {
      clearTimeout(timer);
      controller?.abort();
    };
    const run = () => {
      cancel();
      setResult(undefined);
      if (!navigator.onLine) {
        setResult({ query: term, hits: [], libraryUnavailable: true, audioUnavailable: true });
        return;
      }
      const request = new AbortController();
      controller = request;
      timer = setTimeout(async () => {
        try {
          const response = await fetch(
            "/v2/search?q=" + encodeURIComponent(term),
            {
              credentials: "same-origin",
              cache: "no-store",
              signal: AbortSignal.any([
                request.signal,
                AbortSignal.timeout(8000),
              ]),
            },
          );
          if (!response.ok) {
            await response.body?.cancel();
            if (!request.signal.aborted)
              setResult({ query: term, hits: [], libraryUnavailable: true, audioUnavailable: true });
            return;
          }
          const data = (await response.json()) as {
            results?: unknown;
            unavailableSources?: unknown;
          };
          if (!Array.isArray(data.results) || request.signal.aborted) return;
          const hits = data.results.filter(
            (hit): hit is SearchHit =>
              !!hit &&
              typeof hit.snippet === "string" &&
              Number.isFinite(hit.rankScore) &&
              ((hit.kind === "image" && typeof hit.mediaId === "string") ||
                (hit.kind === "audio" && validAudioHit(hit)) ||
                (hit.kind === "publication" &&
                  typeof hit.memoryId === "string") ||
                (hit.kind === "library" &&
                  Number.isInteger(hit.unitId) &&
                  Number.isSafeInteger(hit.ordinal) &&
                  hit.ordinal >= 0 &&
                  (hit.source === "alexandria" || hit.source === "bible") &&
                  typeof hit.workId === "string" &&
                  typeof hit.editionId === "string" &&
                  typeof hit.title === "string" &&
                  (hit.bible === undefined ||
                    (typeof hit.bible?.book === "string" &&
                      Number.isInteger(hit.bible.chapter) &&
                      Number.isInteger(hit.bible.verse))) &&
                  typeof hit.reference === "string")),
          );
          setResult({
            query: term,
            hits,
            libraryUnavailable:
              Array.isArray(data.unavailableSources) &&
              data.unavailableSources.includes("library"),
            audioUnavailable:
              Array.isArray(data.unavailableSources) &&
              data.unavailableSources.includes("audio"),
          });
        } catch {
          if (!request.signal.aborted)
            setResult({ query: term, hits: [], libraryUnavailable: true, audioUnavailable: true });
        }
      }, 250);
    };
    run();
    window.addEventListener("online", run);
    window.addEventListener("offline", run);
    return () => {
      cancel();
      window.removeEventListener("online", run);
      window.removeEventListener("offline", run);
    };
  }, [term]);
  return useMemo(() => {
    const matches = new Map<string, Hit>();
    const ranks = new Map<string, number>();
    const publications = new Map<string, string>();
    const library: LibrarySearchHit[] = [];
    const audio: MemoryAudioHit[] = [];
    const rankedAudio = new Set<string>();
    if (result?.query !== term)
      return {
        matches,
        ranks,
        publications,
        library,
        audio,
        audioUnavailable: false,
        libraryUnavailable:
          result?.query === term && !!result.libraryUnavailable,
      };
    const currentIds = new Set(memories.map((memory) => memory.id));
    const byMedia = new Map<string, string[]>();
    for (const memory of memories)
      for (const id of imageReferences(memory)) {
        const ids = byMedia.get(id) ?? [];
        ids.push(memory.id);
        byMedia.set(id, ids);
      }
    for (const hit of result.hits) {
      if (hit.kind === "library") {
        library.push(hit);
        continue;
      }
      if (hit.kind === "publication") {
        if (!currentIds.has(hit.memoryId)) continue;
        publications.set(hit.memoryId, hit.snippet);
        ranks.set(hit.memoryId, (ranks.get(hit.memoryId) ?? 0) + hit.rankScore);
      } else if (hit.kind === "audio") {
        for (const memoryId of new Set(byMedia.get(hit.mediaId) ?? [])) {
          audio.push({ ...hit, memoryId });
          if (!rankedAudio.has(memoryId)) {
            rankedAudio.add(memoryId);
            ranks.set(memoryId, (ranks.get(memoryId) ?? 0) + hit.rankScore);
          }
        }
      } else
        for (const id of new Set(byMedia.get(hit.mediaId) ?? [])) {
          if (matches.has(id)) continue;
          matches.set(id, hit);
          ranks.set(id, (ranks.get(id) ?? 0) + hit.rankScore);
        }
    }
    return {
      matches,
      ranks,
      publications,
      library,
      audio,
      audioUnavailable: !!result.audioUnavailable,
      libraryUnavailable: result?.query === term && !!result.libraryUnavailable,
    };
  }, [memories, result, term]);
}
