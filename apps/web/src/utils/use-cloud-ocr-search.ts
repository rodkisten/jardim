import { useEffect, useMemo, useState } from "react";
import { imageReferences, type OcrMemory } from "./image-ocr-index";

type Hit = { mediaId: string; snippet: string };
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
  | LibrarySearchHit;
type Result = {
  query: string;
  hits: SearchHit[];
  libraryUnavailable?: boolean;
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
        setResult({ query: term, hits: [], libraryUnavailable: true });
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
              setResult({ query: term, hits: [], libraryUnavailable: true });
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
          });
        } catch {
          if (!request.signal.aborted)
            setResult({ query: term, hits: [], libraryUnavailable: true });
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
    if (result?.query !== term)
      return {
        matches,
        ranks,
        publications,
        library,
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
      libraryUnavailable: result?.query === term && !!result.libraryUnavailable,
    };
  }, [memories, result, term]);
}
