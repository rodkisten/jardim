import { recognizeOrbImage } from "./image-ocr-transport";
import { processImageOcr } from "./image-ocr-worker";

/** Keep each scheduled invocation bounded to one recognition job. */
export async function runImageOcr(env: Env & { IMAGE_OCR_ENABLED?: string }) {
  if (env.IMAGE_OCR_ENABLED !== "true") return false;
  return processImageOcr(env, (image, correlationId) =>
    recognizeOrbImage(env, image, correlationId),
  );
}
