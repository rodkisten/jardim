import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Play, Pause } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";
import { mediaTime } from "../utils/waveform";
import { useVoiceWaveform } from "../hooks/useVoiceWaveform";

const playbackRates = [1, 1.25, 1.5, 2] as const;
let activeAudio: HTMLAudioElement | null = null;

export function VoicePlayer({ id, url }: { id: string; url: string }) {
  return <VoicePlayback key={JSON.stringify([id, url])} id={id} url={url} />;
}

function VoicePlayback({ id, url }: { id: string; url: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const { result, retry } = useVoiceWaveform(id, url);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [pending, setPending] = useState(false);
  const intent = useRef(0);
  useEffect(() => {
    const el = audio.current;
    return () => {
      intent.current++;
      el?.pause();
      if (activeAudio === el) activeAudio = null;
    };
  }, []);
  const [rateIndex, setRateIndex] = useState(0);
  function cycleRate() {
    const next = (rateIndex + 1) % playbackRates.length;
    if (audio.current) audio.current.playbackRate = playbackRates[next];
    setRateIndex(next);
  }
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
    const request = ++intent.current;
    if (!el.paused || pending) {
      el.pause();
      setPending(false);
      return;
    }
    if (activeAudio && activeAudio !== el) activeAudio.pause();
    activeAudio = el;
    setPending(true);
    try {
      // Invoke play directly inside the tap, before any asynchronous work.
      el.muted = false;
      if (el.ended || el.currentTime < 0.05) {
        try { el.currentTime = 0; } catch { /* Metadata may not be available yet. */ }
      }
      await el.play();
      if (intent.current !== request) return;
      if (result.state === "unavailable") retry();
    } catch (cause) {
      if (intent.current !== request) return;
      if (activeAudio === el) activeAudio = null;
      setError(cause instanceof DOMException && cause.name === "NotAllowedError" ? "O navegador bloqueou a reprodução. Toque para tentar novamente." : "Não foi possível reproduzir o áudio.");
    } finally {
      if (intent.current === request) setPending(false);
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
    <div className="rounded-2xl bg-muted/25 px-3 py-2">
      <audio
        ref={audio}
        src={url}
        preload="auto"
        playsInline
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlaying={(event) => {
          const current = event.currentTarget;
          if (activeAudio && activeAudio !== current) activeAudio.pause();
          activeAudio = current;
          setPending(false);
          setPlaying(true);
        }}
        onPause={(event) => {
          if (activeAudio === event.currentTarget) activeAudio = null;
          setPlaying(false);
        }}
        onEnded={(event) => {
          if (activeAudio === event.currentTarget) activeAudio = null;
          setPlaying(false);
        }}
        onError={() => setError("Não foi possível carregar o áudio.")}
      />
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="default"
          size="icon"
          className="size-11 shrink-0 rounded-full"
          aria-busy={pending}
          aria-label={playing || pending ? "Pausar" : "Reproduzir"}
          onClick={() => void toggle()}
        >
          {playing || pending ? <Pause /> : <Play />}
        </Button>
        <div className="min-w-0 flex-1">
          <div
            className="relative flex h-8 items-center rounded-md focus-within:ring-2 focus-within:ring-ring"
            data-waveform-state={result.state}
          >
            {result.state === "ready" && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-between gap-px"
              >
                {result.peaks.map((peak, index) => (
                  <span
                    key={index}
                    data-waveform-peak={peak}
                    className={
                      index / result.peaks.length < progress
                        ? "min-w-0 flex-1 max-w-[2px] rounded-full bg-primary"
                        : "min-w-0 flex-1 max-w-[2px] rounded-full bg-muted-foreground/55"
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
                  : "h-1 w-full accent-primary"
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
                : "Prévia de áudio"}
            </p>
          )}
        </div>
        <Button type="button" variant="ghost" size="sm" className="shrink-0 rounded-full px-2 text-xs tabular-nums" aria-label={"Alterar velocidade: " + playbackRates[rateIndex] + " vezes"} onClick={cycleRate}>
          {playbackRates[rateIndex]}×
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
