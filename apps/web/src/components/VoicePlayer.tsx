import { useRef, useState, type PointerEvent } from "react";
import { Play, Pause } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";
import { mediaTime } from "../utils/waveform";
import { useVoiceWaveform } from "../hooks/useVoiceWaveform";

export function VoicePlayer({ id, url }: { id: string; url: string }) {
  return <VoicePlayback key={JSON.stringify([id, url])} id={id} url={url} />;
}

function VoicePlayback({ id, url }: { id: string; url: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const { result, retry } = useVoiceWaveform(id, url);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const total =
    Number.isFinite(duration) && duration > 0
      ? duration
      : result.state === "ready"
        ? result.duration
        : 0;
  const progress = total > 0 ? Math.min(1, Math.max(0, time / total)) : 0;
  async function toggle() {
    const el = audio.current;
    if (!el) return;
    setError("");
    try {
      if (el.paused) {
        await el.play();
        if (result.state === "unavailable") retry();
      } else el.pause();
    } catch {
      setError("Não foi possível reproduzir o áudio.");
    }
  }
  function seek(value: number) {
    const el = audio.current;
    if (!el || !total || !Number.isFinite(value)) return;
    try {
      el.currentTime = Math.min(total, Math.max(0, value));
      setTime(el.currentTime);
    } catch {
      setError("Não foi possível mudar a posição do áudio.");
    }
  }
  function seekPointer(event: PointerEvent<HTMLInputElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width > 0) seek(((event.clientX - box.left) / box.width) * total);
  }
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <audio
        ref={audio}
        src={url}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setError("Não foi possível carregar o áudio.")}
      />
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-11 shrink-0 rounded-full"
          aria-label={playing ? "Pausar" : "Reproduzir"}
          onClick={() => void toggle()}
        >
          {playing ? <Pause /> : <Play />}
        </Button>
        <div className="min-w-0 flex-1">
          <div
            className="relative flex h-11 items-center rounded-md focus-within:ring-2 focus-within:ring-ring"
            data-waveform-state={result.state}
          >
            {result.state === "ready" && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center gap-px"
              >
                {result.peaks.map((peak, index) => (
                  <span
                    key={index}
                    data-waveform-peak={peak}
                    className={
                      index / result.peaks.length < progress
                        ? "min-w-0 flex-1 rounded-full bg-primary"
                        : "min-w-0 flex-1 rounded-full bg-muted-foreground/55"
                    }
                    style={{ height: Math.max(4, peak * 95) + "%" }}
                  />
                ))}
              </div>
            )}
            <input
              aria-label="Posição do áudio"
              aria-valuetext={mediaTime(time) + " de " + mediaTime(total)}
              type="range"
              min={0}
              max={total}
              step={0.01}
              disabled={!total}
              value={Math.min(time, total)}
              onChange={(e) => seek(Number(e.target.value))}
              onPointerDown={
                result.state === "ready"
                  ? (event) => {
                      if (event.button !== 0 || !total) return;
                      event.preventDefault();
                      event.currentTarget.focus({ preventScroll: true });
                      event.currentTarget.setPointerCapture(event.pointerId);
                      seekPointer(event);
                    }
                  : undefined
              }
              onPointerMove={
                result.state === "ready"
                  ? (event) => {
                      if (
                        event.currentTarget.hasPointerCapture(event.pointerId)
                      )
                        seekPointer(event);
                    }
                  : undefined
              }
              className={
                result.state === "ready"
                  ? "absolute inset-0 h-full w-full cursor-pointer touch-none opacity-0"
                  : "w-full accent-primary"
              }
            />
          </div>
          <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
            <span>{mediaTime(time)}</span>
            <span>{mediaTime(total)}</span>
          </div>
          {result.state !== "ready" && (
            <p className="mt-1 text-[11px] text-muted-foreground" role="status">
              {result.state === "loading"
                ? "Preparando forma de onda…"
                : "Forma de onda indisponível neste dispositivo."}
            </p>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
