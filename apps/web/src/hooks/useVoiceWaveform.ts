import { useEffect, useState } from "react";
import { decodeWaveform } from "../utils/decode-waveform";
import { readServerWaveform } from "../utils/server-waveform";
import { mediaCache, cacheMetadata, pruneMetadata } from "../utils/media-cache";
import { validWaveform } from "../utils/waveform";

type Result =
  | { state: "loading" | "unavailable" }
  | { state: "ready"; peaks: number[]; duration: number };

export function useVoiceWaveform(id: string, url: string) {
  const [result, setResult] = useState<Result>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setResult({ state: "loading" });
    void (async () => {
      const cached = await mediaCache.metadata.get(id).catch(() => undefined);
      if (signal.aborted) return;
      if (
        cached &&
        cached.waveformVersion === 2 &&
        validWaveform(cached.peaks) &&
        typeof cached.duration === "number" &&
        Number.isFinite(cached.duration) &&
        cached.duration > 0
      ) {
        setResult({
          state: "ready",
          peaks: cached.peaks,
          duration: cached.duration,
        });
        return;
      }
      try {
        const decoded = url.startsWith("blob:") ? await decodeWaveform(url, signal) : (await readServerWaveform("/v2/media/" + encodeURIComponent(id), signal)) ?? await decodeWaveform(url, signal);
        if (signal.aborted) return;
        setResult({ state: "ready", ...decoded });
        void cacheMetadata(id, { ...decoded, waveformVersion: 2 })
          .then(() => pruneMetadata())
          .catch(() => undefined);
      } catch {
        if (!signal.aborted) setResult({ state: "unavailable" });
      }
    })();
    return () => controller.abort();
  }, [id, url, attempt]);
  return { result, retry: () => setAttempt((value) => value + 1) };
}
