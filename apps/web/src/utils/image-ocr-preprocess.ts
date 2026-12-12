/**
 * Normalize document contrast without modifying the source attachment.
 */
export function preprocessOcrPixels(pixels: Uint8ClampedArray): void {
  const histogram = new Uint32Array(256);
  const count = pixels.length / 4;

  if (!count) return;

  for (let i = 0; i < pixels.length; i += 4) {
    const gray = Math.round(
      pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114,
    );
    histogram[gray]++;
  }

  let low = 0;
  let high = 255;
  let accumulated = 0;

  while (low < 255 && accumulated + histogram[low] < count * 0.02)
    accumulated += histogram[low++];

  accumulated = 0;

  while (high > low && accumulated + histogram[high] < count * 0.02)
    accumulated += histogram[high--];

  if (high - low < 40) return;

  const darkRatio = histogram.slice(0, 96).reduce((a, b) => a + b, 0) / count;

  const invert = darkRatio > 0.65;

  for (let i = 0; i < pixels.length; i += 4) {
    const gray =
      pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;

    const normalized = Math.max(
      0,
      Math.min(255, ((gray - low) / (high - low)) * 255),
    );

    const value = invert ? 255 - normalized : normalized;

    pixels[i] = value;
    pixels[i + 1] = value;
    pixels[i + 2] = value;
  }
}
