import { afterEach, expect, test, vi } from "vitest";
import { runAudioTranscripts } from "../apps/api/src/audio-transcript-runner";
import { processAudioTranscript } from "../apps/api/src/audio-transcript-worker";

vi.mock("../apps/api/src/audio-transcript-worker", () => ({
  processAudioTranscript: vi.fn().mockResolvedValue(true),
}));

function environment(enabled: string, backfill: string) {
  return {
    AUDIO_TRANSCRIPTION_ENABLED: enabled,
    AUDIO_TRANSCRIPTION_BACKFILL_ENABLED: backfill,
    DB: {
      prepare: vi.fn(() => ({
        first: vi.fn().mockResolvedValue(null),
      })),
    },
  } as unknown as Env;
}

afterEach(() => vi.clearAllMocks());

test("global kill switch prevents every transcription operation", async () => {
  const env = environment("false", "true");
  expect(await runAudioTranscripts(env)).toBe(false);
  expect(env.DB.prepare).not.toHaveBeenCalled();
  expect(processAudioTranscript).not.toHaveBeenCalled();
});

test("can process an uploaded fixture without scanning the archive", async () => {
  const env = environment("true", "false");
  expect(await runAudioTranscripts(env)).toBe(true);
  expect(env.DB.prepare).not.toHaveBeenCalled();
  expect(processAudioTranscript).toHaveBeenCalledWith(env);
});

test("historical scan requires explicit activation", async () => {
  const env = environment("true", "true");
  await runAudioTranscripts(env);
  expect(env.DB.prepare).toHaveBeenCalledOnce();
  expect(processAudioTranscript).toHaveBeenCalledWith(env);
});
