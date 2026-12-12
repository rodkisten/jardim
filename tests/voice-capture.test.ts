import { describe, expect, it } from "vitest";
import { voiceConstraints, voiceMimeType } from "../apps/web/src/utils/voice-recording";
import { waveform } from "../apps/web/src/utils/waveform";

describe("voice capture", () => {
  it("requests full-band audio without forced automatic gain", () => {
    expect(voiceConstraints).toMatchObject({
      sampleRate: { ideal: 48000 },
      channelCount: { ideal: 1 },
      autoGainControl: { ideal: false },
    });
  });

  it("uses MP4 on Safari and Opus when MP4 is unavailable", () => {
    expect(voiceMimeType((type) => type === "audio/mp4")).toBe("audio/mp4");
    expect(voiceMimeType((type) => type === "audio/webm;codecs=opus")).toBe(
      "audio/webm;codecs=opus",
    );
    expect(voiceMimeType(() => false)).toBeUndefined();
  });

  it("derives the waveform from real peaks and preserves silence", () => {
    expect(waveform(new Float32Array([0, 0.5, -1, 0]), 4)).toEqual([
      0, 0.5, 1, 0,
    ]);
    expect(waveform(new Float32Array([0, 0]), 2)).toEqual([0, 0]);
  });
});
