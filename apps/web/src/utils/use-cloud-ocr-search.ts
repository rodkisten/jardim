import { useEffect, useMemo, useState } from 'react';
import { imageReferences, type OcrMemory } from './image-ocr-index';

type Hit = { mediaId: string; snippet: string };
type Result = { query: string; hits: Hit[] };

/** Debounced, abortable FTS search; associate only currently referenced attachments. */
export function useCloudOcrSearch(memories: OcrMemory[], query: string) {
  const term = query.trim();
  const [result, setResult] = useState<Result>();
  useEffect(() => {
    setResult(undefined);
    if (!term) return;
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const cancel = () => { clearTimeout(timer); controller?.abort(); };
    const run = () => {
      cancel();
      setResult(undefined);
      if (!navigator.onLine) return;
      const request = new AbortController();
      controller = request;
      timer = setTimeout(async () => {
        try {
          const response = await fetch('/v2/ocr/search?q=' + encodeURIComponent(term), {
            credentials: 'same-origin', cache: 'no-store',
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
          });
          if (!response.ok) { await response.body?.cancel(); return; }
          const data = await response.json() as { results?: unknown };
          if (!Array.isArray(data.results) || request.signal.aborted) return;
          const hits = data.results.filter((hit): hit is Hit =>
            !!hit && typeof hit.mediaId === 'string' && typeof hit.snippet === 'string');
          setResult({ query: term, hits });
        } catch { /* Offline cache remains searchable. */ }
      }, 250);
    };
    run();
    window.addEventListener('online', run);
    window.addEventListener('offline', run);
    return () => { cancel(); window.removeEventListener('online', run); window.removeEventListener('offline', run); };
  }, [term]);
  return useMemo(() => {
    const matches = new Map<string, Hit>();
    if (result?.query !== term) return matches;
    const byMedia = new Map<string, string[]>();
    for (const memory of memories) for (const id of imageReferences(memory)) {
      const ids = byMedia.get(id) ?? [];
      ids.push(memory.id);
      byMedia.set(id, ids);
    }
    for (const hit of result.hits) for (const id of byMedia.get(hit.mediaId) ?? []) {
      if (!matches.has(id)) matches.set(id, hit);
    }
    return matches;
  }, [memories, result, term]);
}
