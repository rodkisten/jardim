import { imageOcrIndex } from './image-ocr-index';

/** Import completed cloud results without resurrecting removed local references. */
export async function hydrateCloudOcr(id: string): Promise<boolean> {
  const response = await fetch('/v2/ocr/' + encodeURIComponent(id), {
    credentials: 'same-origin',
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return false;
  }
  const result = await response.json() as { state?: unknown; text?: unknown };
  if (result.state !== 'complete' || typeof result.text !== 'string' || result.text.length > 32000)
    return false;
  const text = result.text;
  return imageOcrIndex.transaction('rw', imageOcrIndex.jobs, async () => {
    const current = await imageOcrIndex.jobs.get(id);
    if (!current) return false;
    await imageOcrIndex.jobs.put({
      ...current, state: 'complete', text, nextAt: 0, lease: undefined,
      error: undefined, attempts: 0,
    });
    return true;
  });
}
