import { expect, test } from "vitest";
import { parseAudioTarget } from "../apps/web/src/utils/audio-target";

const audioId = "12345678-1234-4234-9234-123456789abc";

test("preserves zero and integer timestamps", () => {
  expect(parseAudioTarget({ audioId, audioStartMs: 0 })).toEqual({ audioId, audioStartMs: 0 });
  expect(parseAudioTarget({ audioId, audioStartMs: 2400 })).toEqual({ audioId, audioStartMs: 2400 });
});

test("rejects invalid and unbounded playback targets", () => {
  for (const audioStartMs of [-1, 0.5, "100", Infinity, 86400001, undefined])
    expect(parseAudioTarget({ audioId, audioStartMs })).toEqual({});
  expect(parseAudioTarget({ audioId: "invalid", audioStartMs: 10 })).toEqual({});
});
