import { imageReferences, normalizeOcrText, type OcrJob, type OcrMemory } from './image-ocr-index';

/** Locate a matching attachment and preserve the original spelling in its excerpt. */
export function imageOcrMatch(memory: OcrMemory, jobs: OcrJob[], query: string) {
  const term = normalizeOcrText(query);
  if (!term) return undefined;
  const ids = new Set(imageReferences(memory));
  for (const job of jobs) {
    if (!ids.has(job.id) || job.state !== 'complete' || !job.text) continue;
    const words = job.text.trim().split(/\s+/);
    const normalized = words.map(normalizeOcrText).join(' ');
    const offset = normalized.indexOf(term);
    if (offset < 0) continue;
    const index = normalized.slice(0, offset).split(' ').length - 1;
    const start = Math.max(0, index - 5);
    const end = Math.min(words.length, index + term.split(' ').length + 12);
    return { mediaId: job.id, snippet: (start ? '…' : '') + words.slice(start, end).join(' ') + (end < words.length ? '…' : '') };
  }
  return undefined;
}
