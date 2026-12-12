import { imageReferences, type OcrMemory } from './image-ocr-index';

/** Discover only published-note references; the server validates the media type. */
export class CloudOcrDiscovery {
  private accepted = new Set<string>();
  private cursor = 0;

  async reconcile(memories: OcrMemory[]) {
    if (!navigator.onLine) return;
    const ids = [...new Set(memories.flatMap(imageReferences))];
    const active = new Set(ids);
    for (const id of this.accepted) if (!active.has(id)) this.accepted.delete(id);
    const pending = ids.filter((id) => !this.accepted.has(id));
    if (!pending.length) return;
    const start = this.cursor % pending.length;
    const batch = [...pending.slice(start), ...pending.slice(0, start)].slice(0, 4);
    this.cursor += batch.length;
    await Promise.all(batch.map(async (id) => {
      try {
        const response = await fetch('/v2/ocr/' + encodeURIComponent(id), {
          method: 'POST',
          credentials: 'same-origin',
          signal: AbortSignal.timeout(5000),
        });
        if (response.ok || response.status === 415) this.accepted.add(id);
        await response.body?.cancel();
      } catch {
        // Retry on a later tick without blocking the local OCR fallback.
      }
    }));
  }
}
