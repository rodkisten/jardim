import { liveQuery } from "dexie";
import { CloudOcrDiscovery } from "./image-ocr-cloud-discovery";
import { hydrateCloudOcr } from "./image-ocr-cloud-cache";
import { db } from "./db";
import {
  imageOcrIndex,
  processOcrJob,
  reconcileOcrJobs,
  type OcrMemory,
  type OcrSource,
} from "./image-ocr-index";

const isImage = (type: string) =>
  /^image\/(?:jpeg|png|webp|avif|gif|bmp|tiff|heic|heif)$/i.test(
    type.split(";")[0],
  );

async function source(id: string): Promise<OcrSource> {
  if (navigator.onLine) {
    try {
      if (await hydrateCloudOcr(id)) return null;
      const response = await fetch("/v2/ocr/" + encodeURIComponent(id), {
        credentials: "same-origin",
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) {
        const result = (await response.json()) as { state?: unknown };
        if (result.state === "pending" || result.state === "running")
          return null;
      } else await response.body?.cancel();
    } catch {
      // Local recognition remains available during cloud outages.
    }
  }
  const local = await db.attachments.get(id);
  if (local) return isImage(local.blob.type) ? local.blob : "unsupported";
  if (!navigator.onLine) return null;
  // Only fetch private, immutable attachments already referenced by a synced memory.
  const url = "/v2/media/" + encodeURIComponent(id);
  const options = {
    credentials: "same-origin" as const,
    cache: "no-store" as const,
  };
  const head = await fetch(url, {
    ...options,
    method: "HEAD",
    signal: AbortSignal.timeout(15000),
  });
  if (!head.ok) {
    throw Error(`Anexo indisponível: HTTP ${head.status}`);
  }
  if (!isImage(head.headers.get("Content-Type") ?? "")) return "unsupported";
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    throw Error(`Download da imagem: HTTP ${response.status}`);
  }
  const image = await response.blob();
  if (!isImage(image.type) || !image.size || image.size > 12 * 1024 * 1024)
    throw Error("Anexo OCR inválido.");
  return image;
}

export function startImageOcr() {
  let current: OcrMemory[] | undefined;
  let localImageIds: string[] = [];
  let dirty = false;
  let running = false;
  let stopped = false;
  let lastReconciled = 0;
  const cloud = new CloudOcrDiscovery();
  let cloudRunning = false;

  async function tick() {
    if (
      stopped ||
      running ||
      !current ||
      document.visibilityState !== "visible"
    )
      return;
    running = true;
    if (!cloudRunning) {
      cloudRunning = true;
      void cloud
        .reconcile(current)
        .catch(() => {})
        .finally(() => {
          cloudRunning = false;
        });
    }
    try {
      if (dirty || Date.now() - lastReconciled > 60000) {
        dirty = false;
        await reconcileOcrJobs(imageOcrIndex, current, localImageIds);
        lastReconciled = Date.now();
      }
      if (stopped || document.visibilityState !== "visible") return;
      const processed = await processOcrJob(
        imageOcrIndex,
        source,
        async (image) => {
          const { recognizeImage } = await import("./image-ocr-engine");
          return recognizeImage(image);
        },
      );
      if (processed && !stopped) setTimeout(() => void tick(), 250);
    } catch {
      // The diary remains usable even if IndexedDB or OCR initialization is unavailable.
      dirty = true;
    } finally {
      running = false;
    }
  }

  const subscription = liveQuery(async () => {
    const [memories, attachments] = await Promise.all([
      db.memories.toArray(),
      db.attachments.toArray(),
    ]);
    return {
      memories,
      localImageIds: attachments
        .filter((attachment) => isImage(attachment.blob.type))
        .map((attachment) => attachment.id),
    };
  }).subscribe({
    next(snapshot) {
      current = snapshot.memories;
      localImageIds = snapshot.localImageIds;
      dirty = true;
      void tick();
    },
  });
  const wake = () => void tick();
  const interval = setInterval(wake, 15000);
  window.addEventListener("online", wake);
  window.addEventListener("jardim:ocr:wake", wake);
  document.addEventListener("visibilitychange", wake);
  return () => {
    stopped = true;
    subscription.unsubscribe();
    clearInterval(interval);
    window.removeEventListener("online", wake);
    window.removeEventListener("jardim:ocr:wake", wake);
    document.removeEventListener("visibilitychange", wake);
  };
}
