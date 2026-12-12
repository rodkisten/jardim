import { recognizeOrbImage } from './image-ocr-transport';
import { processImageOcr } from './image-ocr-worker';

/** Keep each scheduled invocation bounded to one recognition job. */
export async function runImageOcr(env: Env) {
  return processImageOcr(env, (image) => recognizeOrbImage(env, image));
}
