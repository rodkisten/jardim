import { expect, test } from "vitest";
import {
  waveform,
  waveformChannels,
  validWaveform,
  mediaTime,
} from "../apps/web/src/utils/waveform";
test("normalizes real peaks", () =>
  expect(waveform(new Float32Array([0, 0.25, -0.5, 1]), 2)).toEqual([0.25, 1]));
test("handles silence and unknown duration", () => {
  expect(waveform(new Float32Array(4), 2)).toEqual([0, 0]);
  expect(mediaTime(Infinity)).toBe("0:00");
  expect(mediaTime(84)).toBe("1:24");
});

test("audio visualization keeps silence and handles finite durations", () => {
  expect(waveform(new Float32Array())).toEqual([]);
  expect(waveform(new Float32Array(48))).toEqual(Array(48).fill(0));
  const samples = new Float32Array(480);
  samples.fill(0.5, 0, 240);
  samples.fill(0.1, 240);
  const peaks = waveform(samples, 48);
  expect(peaks[0]).toBe(1);
  expect(peaks[47]).toBeCloseTo(0.2);
  expect(mediaTime(61.7)).toBe("1:01");
});

test("uses all channels and retains true silent intervals", () => {
  const left = new Float32Array([0, 0, 0.25, 0.25, 0, 0]);
  const right = new Float32Array([0, 0, 1, -1, 0.5, 0]);
  expect(waveformChannels([left, right], 3)).toEqual([0, 1, 0.5]);
  expect(validWaveform([0, 1, 0.5])).toBe(true);
  expect(validWaveform([0, NaN])).toBe(false);
  expect(validWaveform([])).toBe(false);
  expect(validWaveform([1.1])).toBe(false);
});
