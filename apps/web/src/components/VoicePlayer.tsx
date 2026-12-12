import { mediaCache, cacheMetadata, pruneMetadata } from "../utils/media-cache";
import { useEffect, useRef, useState } from "react";
import { Play, Pause, AudioLines } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";
import { mediaTime } from "../utils/waveform";
import { decodeWaveform } from "../utils/decode-waveform";

const speeds = [1, 1.25, 1.5, 2];

export function VoicePlayer({
  id,
  url,
  blob,
}: {
  id: string;
  url: string;
  blob?: Blob;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const [speed, setSpeed] = useState(1);
  const [analysis, setAnalysis] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const [attempt, retry] = useState(0);

  useEffect(() => {
    setTime(0);
    setDuration(0);
    setPlaying(false);
    setError("");
    setSpeed(1);
  }, [id, url]);

  useEffect(() => {
    const controller = new AbortController();
    setPeaks([]);
    setAnalysis("loading");
    async function analyze() {
      try {
        const cached = await mediaCache.metadata.get(id).catch(() => undefined);
        if (controller.signal.aborted) return;
        const result = cached?.peaks?.length
          ? { peaks: cached.peaks, duration: cached.duration }
          : await decodeWaveform(url, controller.signal, blob);
        if (controller.signal.aborted) return;
        setPeaks(result.peaks);
        if (result.duration && Number.isFinite(result.duration))
          setDuration((current) => current || result.duration!);
        setAnalysis("ready");
        if (!cached?.peaks?.length)
          void cacheMetadata(id, result)
            .then(() => pruneMetadata())
            .catch(() => undefined);
      } catch {
        if (!controller.signal.aborted) setAnalysis("failed");
      }
    }
    void analyze();
    return () => controller.abort();
  }, [id, url, blob, attempt]);

  async function toggle() {
    const el = audio.current;
    if (!el) return;
    try {
      setError("");
      if (el.paused) {
        await el.play();
        if (analysis === "failed") retry((value) => value + 1);
      } else el.pause();
    } catch {
      setError("Não foi possível reproduzir o áudio.");
    }
  }

  function seek(next: number) {
    if (!audio.current || duration <= 0) return;
    audio.current.currentTime = Math.min(duration, Math.max(0, next));
    setTime(audio.current.currentTime);
  }

  const progress = duration > 0 ? time / duration : 0;
  return (
    <div className="not-prose min-w-0 max-w-full rounded-xl border border-border bg-card p-3 font-sans">
      <audio
        ref={audio}
        src={url}
        preload="metadata"
        onLoadedMetadata={(event) => {
          const value = event.currentTarget.duration;
          if (Number.isFinite(value) && value > 0) setDuration(value);
        }}
        onDurationChange={(event) => {
          const value = event.currentTarget.duration;
          if (Number.isFinite(value) && value > 0) setDuration(value);
        }}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setError("Não foi possível abrir o áudio.")}
      />
      <div className="flex min-w-0 items-center gap-3">
        <Button
          type="button"
          size="icon"
          className="shrink-0 rounded-full"
          aria-label={playing ? "Pausar" : "Reproduzir"}
          onClick={() => void toggle()}
        >
          {playing ? <Pause /> : <Play />}
        </Button>
        <div className="min-w-0 flex-1">
          {peaks.length > 0 ? (
            <div aria-hidden="true" className="flex h-10 items-center gap-px">
              {peaks.map((peak, index) => (
                <span
                  key={index}
                  className={
                    index / peaks.length < progress
                      ? "min-w-0 flex-1 rounded bg-primary"
                      : "min-w-0 flex-1 rounded bg-muted-foreground/40"
                  }
                  style={{ height: Math.max(5, peak * 100) + "%" }}
                />
              ))}
            </div>
          ) : (
            <div className="flex h-10 items-center gap-2 text-xs text-muted-foreground">
              <AudioLines className="size-4 shrink-0" />
              {analysis === "loading"
                ? "Analisando áudio…"
                : "Forma de onda indisponível"}
            </div>
          )}
          <input
            aria-label="Posição do áudio"
            type="range"
            min={0}
            max={duration}
            step={0.1}
            value={Math.min(time, duration)}
            disabled={duration <= 0}
            onChange={(event) => seek(event.currentTarget.valueAsNumber)}
            className="w-full min-w-0 accent-primary"
          />
          <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
            <span>{mediaTime(time)}</span>
            <span>{mediaTime(duration)}</span>
          </div>
        </div>
        <button
          type="button"
          className="shrink-0 rounded-md px-1 py-2 text-xs font-medium tabular-nums hover:bg-muted"
          aria-label={"Velocidade de reprodução: " + speed + " vezes"}
          onClick={() => {
            const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
            if (audio.current) audio.current.playbackRate = next;
            setSpeed(next);
          }}
        >
          {speed.toLocaleString("pt-BR")}×
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
