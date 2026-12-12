import { expect, test } from "vitest";
import { preprocessOcrPixels } from "../apps/web/src/utils/image-ocr-preprocess";

const pixel = (value: number) => [value, value, value, 255];

test("normalizes dark screenshots to light backgrounds", () => {
  const data = new Uint8ClampedArray([
    ...Array.from({ length: 90 }, () => pixel(30)).flat(),
    ...Array.from({ length: 10 }, () => pixel(220)).flat(),
  ]);

  preprocessOcrPixels(data);

  expect(data[0]).toBe(255);
  expect(data[360]).toBe(0);
});

test("preserves light document polarity", () => {
  const data = new Uint8ClampedArray([
    ...Array.from({ length: 90 }, () => pixel(240)).flat(),
    ...Array.from({ length: 10 }, () => pixel(30)).flat(),
  ]);

  preprocessOcrPixels(data);

  expect(data[0]).toBe(255);
  expect(data[360]).toBe(0);
});

test("does not amplify uniform images", () => {
  const data = new Uint8ClampedArray(pixel(128));
  preprocessOcrPixels(data);
  expect([...data]).toEqual(pixel(128));
});
