import { describe, expect, it } from 'vitest';
import { isAnimatedPng, isAnimatedWebp } from '../apps/api/src/image-animation';

describe('Orb animation protection', () => {
  it('preserves APNG', () => {
    const bytes = new Uint8Array(20);
    bytes.set([97, 99, 84, 76], 12);
    expect(isAnimatedPng(bytes)).toBe(true);
  });

  it('preserves animated WebP', () => {
    const bytes = new Uint8Array(22);
    bytes.set([82, 73, 70, 70], 0);
    bytes.set([87, 69, 66, 80], 8);
    bytes.set([86, 80, 56, 88, 1, 0, 0, 0, 2], 12);
    expect(isAnimatedWebp(bytes)).toBe(true);
  });
});
