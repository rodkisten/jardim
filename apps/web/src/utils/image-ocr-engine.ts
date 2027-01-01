import { preprocessOcrPixels } from "./image-ocr-preprocess";
import { createWorker, OEM, type Worker } from "tesseract.js";
async function rasterize(blob: Blob): Promise<Blob> {
  // Decode browser-supported formats (including AVIF/WebP) and bound the OCR raster.
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight)
      throw Error("Imagem inválida.");
    const scale = Math.min(
      1,
      2800 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw Error("Canvas indisponível.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    preprocessOcrPixels(pixels.data);
    context.putImageData(pixels, 0, 0);

    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((value) =>
        value ? resolve(value) : reject(Error("Imagem inválida.")),
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function recognizeImage(blob: Blob, signal?: AbortSignal): Promise<string> {
  signal?.throwIfAborted();
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let expired = false;
  let cancel: (() => void) | undefined;
  try {
    const work = async () => {
      const image = await rasterize(blob);
      if (expired) throw Error("OCR cancelado.");
      // Explicit same-origin assets avoid CDN requests and respect Jardim's worker CSP.
      worker = await createWorker("por+eng", OEM.LSTM_ONLY, {
        workerPath: "/ocr/v7/worker.min.js",
        corePath: "/ocr/v7/tesseract-core-lstm.wasm.js",
        langPath: "/ocr/v7",
        workerBlobURL: false,
        cacheMethod: "none",
        errorHandler: () => undefined,
      });
      if (expired) {
        await worker.terminate();
        throw Error("OCR expirado.");
      }
      const result = await worker.recognize(image);
      return result.data.text.trim().slice(0, 32000);
    };
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error("OCR expirado.")), 90000);
        cancel = () => reject(Error("OCR cancelado."));
        signal?.addEventListener("abort", cancel, { once: true });
        if (signal?.aborted) cancel();
      }),
    ]);
  } finally {
    expired = true;
    clearTimeout(timer);
    if (cancel) signal?.removeEventListener("abort", cancel);
    await worker?.terminate();
  }
}
