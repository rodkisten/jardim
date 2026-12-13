import type { FailureReporter } from "./observability";
import { recognizeOrbImage } from "./image-ocr-transport";
import { processImageOcr } from "./image-ocr-worker";
import { backfillImageOcr } from "./image-ocr-backfill";

/** Keep each scheduled invocation bounded to ten recognition jobs and one backfill page. */
export async function runImageOcr(
  env: Env & { IMAGE_OCR_ENABLED?: string },
  reportFailure?: FailureReporter,
) {
  if (env.IMAGE_OCR_ENABLED !== "true") return false;
  const started = Date.now();
  let processed = 0;
  // Stop admitting new work before the next cron tick; each job has its own lease.
  while (processed < 10 && Date.now() - started < 150000) {
    if (
      !(await processImageOcr(
        env,
        (image, correlationId) => recognizeOrbImage(env, image, correlationId),
        reportFailure,
      ))
    )
      break;
    processed++;
  }
  try {
    await backfillImageOcr(env);
  } catch {
    console.warn("ocr.backfill_failed");
    reportFailure?.("ocr", new Error("ocr_backfill_failed"));
  }
  return processed > 0;
}
