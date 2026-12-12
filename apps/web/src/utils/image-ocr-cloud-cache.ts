import { imageOcrIndex } from "./image-ocr-index";

/** Import completed cloud results without resurrecting removed local references. */
export async function hydrateCloudOcr(id: string): Promise<boolean> {
  const response = await fetch("/v2/ocr/" + encodeURIComponent(id), {
    credentials: "same-origin",
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return false;
  }
  const result = (await response.json()) as {
    state?: unknown;
    text?: unknown;
    engine?: unknown;
  };
  if (
    result.state !== "complete" ||
    typeof result.text !== "string" ||
    result.text.length > 32000
  )
    return false;
  const text = result.text;
  return imageOcrIndex.transaction("rw", imageOcrIndex.jobs, async () => {
    const current = await imageOcrIndex.jobs.get(id);
    if (!current) return false;
    if (
      current.origin === "cloud" &&
      current.text === text &&
      current.engine === result.engine &&
      current.state === "complete"
    )
      return true;
    await imageOcrIndex.jobs.put({
      ...current,
      state: "complete",
      text,
      nextAt: 0,
      lease: undefined,
      error: undefined,
      attempts: 0,
      origin: "cloud",
      engine: typeof result.engine === "string" ? result.engine : undefined,
    });
    return true;
  });
}
