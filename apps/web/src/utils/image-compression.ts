import { draftMediaId } from './composer-cloud-media';
import {
  defaultImageOptions,
  normalizeImageOptions,
  isAnimatedWebp,
  isAnimatedPng,
  type ImageOptions,
} from './image-options';
export type { ImageFormat } from './image-options';
export type CompressionResult = {
  original: File;
  file: File;
  status: 'optimized' | 'preserved' | 'fallback';
  reason: string;
};
// Decode the result before storing it: Safari may reject a codec output despite valid bytes.
async function decodableImage(blob: Blob): Promise<boolean> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      bitmap.close();
      return true;
    } catch {
      // Some Safari versions support <img> decoding even when ImageBitmap fails.
    }
  }
  if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') return true;
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image.naturalWidth > 0 && image.naturalHeight > 0;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function shouldCompress(file: Pick<File, 'type'>) {
  return [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/heic',
    'image/heif',
  ].includes(file.type);
}
export async function optimizeImage(
  file: File,
  options: ImageOptions = defaultImageOptions,
): Promise<CompressionResult> {
  const keep = (status: CompressionResult['status'], reason: string): CompressionResult => ({
    original: file,
    file,
    status,
    reason,
  });
  if (!shouldCompress(file)) return keep('preserved', 'Formato preservado');
  // Preserve potentially animated formats; AVIF sequences and APNG are not flattened.
  if (
    file.type === 'image/avif' ||
    (file.type === 'image/png' && isAnimatedPng(new Uint8Array(await file.arrayBuffer())))
  )
    return keep('preserved', 'Formato preservado para evitar perda de animação');
  if (file.type === 'image/webp' && isAnimatedWebp(new Uint8Array(await file.arrayBuffer())))
    return keep('preserved', 'WebP animado preservado');
  if (file.type === 'image/jpeg' && file.size <= 24 * 1024 * 1024) {
    try {
      const settings = normalizeImageOptions(options);
      const id = await draftMediaId(file);
      const url = '/v2/media/' + id + '/original';
      const uploaded = await fetch(url, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': file.type },
        body: file,
        signal: AbortSignal.timeout(60000),
      });
      if (!uploaded.ok) throw Error('Upload original: ' + uploaded.status);
      const query = new URLSearchParams({
        optimize: '1',
        dimension: String(Math.min(4000, settings.maxDimension)),
        quality: String(Math.max(30, Math.min(95, settings.quality))),
        format: settings.format,
      });
      const response = await fetch(url + '?' + query, {
        credentials: 'same-origin',
        signal: AbortSignal.timeout(60000),
      });
      if (!response.ok || response.headers.get('X-Jardim-Media-Engine') !== 'orb')
        throw Error('Orb Media Engine indisponível');
      const blob = await response.blob();
      if (!blob.size || blob.type !== 'image/' + settings.format)
        throw Error('Resposta de mídia inválida');
      if (blob.size >= file.size) return keep('preserved', 'Original menor que o resultado');
      if (!(await decodableImage(blob))) throw Error('Imagem não decodificável');
      return {
        original: file,
        file: new File([blob], file.name.replace(/\.[^.]+$/, '') + '.' + settings.format, {
          type: blob.type,
          lastModified: file.lastModified,
        }),
        status: 'optimized',
        reason: 'Orb Media Engine',
      };
    } catch (error) {
      return keep('fallback', error instanceof Error ? error.message : 'Falha na nuvem');
    }
  }
  if (typeof Worker === 'undefined') return keep('fallback', 'Worker indisponível');
  let worker: Worker | undefined;
  try {
    const settings = normalizeImageOptions(options);
    worker = new Worker(new URL('../workers/image.worker.ts', import.meta.url), { type: 'module' });
    const active = worker;
    const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Compressão excedeu o tempo limite')), 60000);
      active.onmessage = (event: MessageEvent<{ bytes?: ArrayBuffer; error?: string }>) => {
        clearTimeout(timer);
        if (event.data.bytes) resolve(event.data.bytes);
        else reject(Error(event.data.error || 'Codec indisponível'));
      };
      active.onerror = (event) => {
        clearTimeout(timer);
        reject(Error(event.message || 'Falha ao carregar worker ou WASM'));
      };
      active.onmessageerror = () => {
        clearTimeout(timer);
        reject(Error('Resposta inválida do worker'));
      };
      active.postMessage({ id: 1, file, options: settings });
    });
    if (!bytes.byteLength) throw Error('Encoder retornou arquivo vazio');
    if (bytes.byteLength >= file.size) return keep('preserved', 'Original menor que o resultado');
    if (!(await decodableImage(new Blob([bytes], { type: 'image/' + settings.format }))))
      return keep('fallback', 'Imagem comprimida não pôde ser decodificada. Original preservado.');
    return {
      original: file,
      file: new File([bytes], file.name.replace(/\.[^.]+$/, '') + '.' + settings.format, {
        type: 'image/' + settings.format,
        lastModified: file.lastModified,
      }),
      status: 'optimized',
      reason: 'Compressão WASM',
    };
  } catch (e) {
    return keep('fallback', e instanceof Error ? e.message : 'Falha na compressão');
  } finally {
    worker?.terminate();
  }
}
export async function prepareImages(
  files: File[],
  options: ImageOptions,
  onProgress?: (done: number, total: number) => void,
) {
  const output: CompressionResult[] = [];
  for (const file of files) {
    output.push(await optimizeImage(file, options));
    onProgress?.(output.length, files.length);
  }
  return output;
}
