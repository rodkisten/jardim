import { DisplayDate } from "../../../components/DisplayDate"
import { useEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { Button } from "@rodkisten/girassol/react"
import { Mic, Pause, Play, Square, X } from "lucide-react"
import { setUpdateBlocker } from "../../../utils/update-guard"
import { createNativeVoiceSession } from "./voiceNativeSession"
import { cacheCapturedWaveform } from "./voiceCapturedWaveform"
import { enhanceRecordedVoice } from "./voiceNeuralFinalize"
import { createVoiceStudio } from "./voiceStudio"
import { deliverVoiceRecording } from "./voiceDelivery"
import { VoiceMasterControls } from "./VoiceMasterControls"
import { masterDefaults } from "./voiceMasterSettings"
import { studioDb } from "../../studio/studio-store"
import { syncStudioAudio } from "../../studio/studio-sync"
import {
  audioExtension,
  downloadVoiceDiagnostic,
  type VoiceDiagnostics,
} from "./voiceDiagnostics"
import {
  voiceProfiles,
  voiceConstraints,
  type VoiceProfile,
  type NoiseMode,
} from "./voiceProfiles"

import {
  saveVoiceDraft,
  deleteVoiceDraft,
  listVoiceDrafts,
} from "./voiceRecovery"

type Props = {
  onFiles: (files: File[]) => void
  onError: (message: string) => void
  onFallback: () => void
  onPersistRecording?: (file: File, id: string) => Promise<void>
  localScope?: string
  compact?: boolean
  catalogTitle?: string
  sharedTransition?: boolean
  catalogLocation?: import("../../studio/studio-store").StudioLocation
}
type Session = {
  recorder: MediaRecorder
  stream: MediaStream
  processed?: MediaStream
  context?: AudioContext
  meter?: AudioWorkletNode
  native?: Awaited<ReturnType<typeof createNativeVoiceSession>>
  frame: number
  timer?: ReturnType<typeof setInterval>
  cancelled: boolean
  rawRecorder?: MediaRecorder
}
export function VoiceRecorder({
  onFiles,
  onError,
  onFallback,
  localScope,
  compact = false,
  onPersistRecording,
  catalogTitle,
  catalogLocation,
  sharedTransition,
}: Props) {
  const reducedMotion = useReducedMotion()
  const [recordingId, setRecordingId] = useState<string>()
  const session = useRef<Session | null>(null)
  const mounted = useRef(true)
  const starting = useRef(false)
  const callbacks = useRef({ onFiles, onError })
  useEffect(() => {
    callbacks.current = { onFiles, onError }
  }, [onFiles, onError])
  const [state, setState] = useState<
    "idle" | "starting" | "recording" | "paused" | "stopping"
  >("idle")
  const [seconds, setSeconds] = useState(0)
  const [diagnostics, setDiagnostics] = useState<VoiceDiagnostics>()
  const [dynamics, setDynamics] = useState<{
    input: number
    output: number
    gain: number
    reduction: number
    clipped: number
  }>()
  const [peaks, setPeaks] = useState<number[]>([])
  const [profile, setProfile] = useState<VoiceProfile>("studio")
  const [master, setMaster] = useState(masterDefaults)
  const [noise, setNoise] = useState<NoiseMode>("off")
  const [quality, setQuality] = useState(192000)
  const [experimental, setExperimental] = useState(false)
  const [neuralStrength, setNeuralStrength] = useState(0)
  const [recovered, setRecovered] = useState<
    Awaited<ReturnType<typeof listVoiceDrafts>>
  >([])
  useEffect(() => {
    void listVoiceDrafts()
      .then((drafts) => drafts.filter((draft) => draft.scope === localScope))
      .then(setRecovered)
      .catch(() => undefined)
  }, [localScope])
  async function recover(draft: (typeof recovered)[number]) {
    const type = draft.mime.split(";")[0]
    const file = new File(
        draft.chunks,
        "voz-" + draft.id + (type === "audio/mp4" ? ".m4a" : ".webm"),
        {
          type,
        },
      )
    if (localScope) {
      if (!onPersistRecording) return
      try {
        await onPersistRecording(file, draft.id)
        await deleteVoiceDraft(draft.id)
      } catch {
        onError("Não foi possível guardar a gravação recuperada.")
        return
      }
    } else onFiles([file])
    setRecovered((old) => old.filter((item) => item.id !== draft.id))
  }
  function release(s: Session) {
    s.native?.cancel()
    cancelAnimationFrame(s.frame)
    if (s.meter) {
      s.meter.port.onmessage = null
      s.meter.port.close()
      s.meter.disconnect()
    }
    clearInterval(s.timer)
    s.processed?.getTracks().forEach((t) => t.stop())
    s.stream.getTracks().forEach((t) => t.stop())
    void s.context?.close().catch(() => undefined)
    if (session.current === s) session.current = null
    setUpdateBlocker("voice-recording", false)
  }
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const s = session.current
      if (s) {
        s.cancelled = true
        if (s.recorder.state !== "inactive") s.recorder.stop()
        release(s)
      }
    }
  }, [])
  async function start() {
    if (starting.current || session.current) return
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      onFallback()
      return
    }
    starting.current = true
    setState("starting")
    setUpdateBlocker("voice-recording", true)
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: voiceConstraints(profile, noise),
      })
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop())
        setUpdateBlocker("voice-recording", false)
        return
      }
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/webm",
      ].find((t) => MediaRecorder.isTypeSupported(t))
      const studio =
        profile === "podcast"
          ? await createVoiceStudio(stream, master).catch(() => undefined)
          : undefined
      if (!mounted.current) {
        studio?.stream.getTracks().forEach((track) => track.stop())
        void studio?.context.close()
        stream.getTracks().forEach((track) => track.stop())
        setUpdateBlocker("voice-recording", false)
        return
      }
      const recordingStream = studio?.stream ?? stream
      let recorder: MediaRecorder
      try {
        recorder = new MediaRecorder(recordingStream, {
          ...(mimeType ? { mimeType } : {}),
          audioBitsPerSecond: quality,
        })
      } catch (error) {
        studio?.stream.getTracks().forEach((track) => track.stop())
        void studio?.context.close()
        throw error
      }
      const s: Session = {
        recorder,
        stream,
        processed: studio?.stream,
        context: studio?.context,
        frame: 0,
        cancelled: false,
      }
      const settings = stream.getAudioTracks()[0]?.getSettings()
      console.info("audio.capture.config", {
        sampleRate: settings?.sampleRate,
        channelCount: settings?.channelCount,
        echoCancellation: settings?.echoCancellation,
        noiseSuppression: settings?.noiseSuppression,
        autoGainControl: settings?.autoGainControl,
        profile,
        noise,
        mastering: Boolean(studio),
        master: studio ? master : undefined,
        mime: recorder.mimeType,
        bitrate: recorder.audioBitsPerSecond,
      })
      session.current = s
      setDynamics(undefined)
      if (studio?.adaptive && studio.limiter) {
        studio.adaptive.port.onmessage = (event) => {
          if (session.current !== s || recorder.state !== "recording") return
          const d = event.data
          setDynamics((old) => ({
            input: d.inputPeak,
            output: old?.output ?? 0,
            gain: d.gainDb,
            reduction: old?.reduction ?? 0,
            clipped: d.clipped,
          }))
        }
        studio.limiter.port.onmessage = (event) => {
          if (session.current !== s || recorder.state !== "recording") return
          const d = event.data
          setDynamics((old) => ({
            input: old?.input ?? 0,
            output: d.outputPeak,
            gain: old?.gain ?? 0,
            reduction: d.reductionDb - studio.compressor.reduction,
            clipped: old?.clipped ?? 0,
          }))
        }
      }
      const rawChunks: Blob[] = []
      let rawBytes = 0
      let rawComplete = Promise.resolve()
      if (studio) {
        try {
          const raw = new MediaRecorder(stream, {
            ...(mimeType ? { mimeType } : {}),
            audioBitsPerSecond: quality,
          })
          s.rawRecorder = raw
          rawComplete = new Promise<void>((resolve) => {
            raw.onstop = () => resolve()
            raw.onerror = () => resolve()
          })
          raw.ondataavailable = (e) => {
            rawBytes += e.data.size
            if (rawBytes <= 12 * 1024 * 1024) rawChunks.push(e.data)
            else if (raw.state !== "inactive") raw.stop()
          }
        } catch {
          /* Diagnostics must not prevent capture. */
        }
      }
      const chunks: Blob[] = []
      const envelope: number[] = []
      const appendLevel = (level: number) => {
        if (envelope.length < 45000) envelope.push(level)
      }
      const draftId = crypto.randomUUID()
      setRecordingId(draftId)
      let writes = Promise.resolve()
      let storageFailed = false
      let bytes = 0
      recorder.ondataavailable = (e) => {
        if (!e.data.size) return
        chunks.push(e.data)
        bytes += e.data.size
        const snapshot = {
          id: draftId,
          scope: localScope,
          chunks: [...chunks],
          mime: recorder.mimeType || e.data.type,
          updated: Date.now(),
          envelope: [...envelope],
          intervalMs: 80,
        }
        writes = writes
          .then(async () => {
            await saveVoiceDraft(snapshot)
          })
          .catch(() => {
            if (!storageFailed)
              callbacks.current.onError(
                "Não foi possível salvar a recuperação local do áudio.",
              )
            storageFailed = true
          })
        if (bytes > 11 * 1024 * 1024 && recorder.state !== "inactive") {
          setState("stopping")
          recorder.stop()
        }
      }
      recorder.onerror = () => {
        callbacks.current.onError(
          "Falha na gravação. Tentando preservar o áudio capturado.",
        )
        if (recorder.state !== "inactive") recorder.stop()
      }
      recorder.onstop = async () => {
        if (mounted.current) setState("stopping")
        setUpdateBlocker("voice-finalizing", true)
        try {
          const type = (
            recorder.mimeType ||
            chunks[0]?.type ||
            "audio/mp4"
          ).split(";")[0]
          const original = new Blob(chunks, { type })
          if (s.rawRecorder && s.rawRecorder.state !== "inactive")
            s.rawRecorder.stop()
          await Promise.race([
            rawComplete,
            new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
          ])
          const raw = studio
            ? new Blob(rawChunks, {
                type: s.rawRecorder?.mimeType.split(";")[0] || type,
              })
            : original
          const native =
            !s.cancelled && s.native
              ? await s.native.finish().catch(() => undefined)
              : undefined
          const captured =
            native && native.size <= 11 * 1024 * 1024 ? native : original
          let loudness: Record<string, unknown> | undefined
          const blob =
            !s.cancelled &&
            profile !== "music" &&
            (neuralStrength > 0 || profile === "podcast")
              ? await enhanceRecordedVoice(
                  captured,
                  neuralStrength,
                  quality,
                  profile === "podcast",
                  (metrics) => {
                    loudness = metrics
                  },
                ).catch(() => captured)
              : captured
          const outputType = blob.type || type
          if (!s.cancelled && blob === captured)
            await cacheCapturedWaveform(blob, envelope).catch(() => undefined)
          release(s)
          if (!mounted.current) return
          if (s.cancelled)
            void writes
              .then(() => deleteVoiceDraft(draftId))
              .catch(() => undefined)
          if (!s.cancelled && blob.size) {
            const {
              deviceId: _device,
              groupId: _group,
              ...captureSettings
            } = settings ?? {}
            const diagnostic: VoiceDiagnostics = {
              id: draftId,
              raw: rawBytes > 12 * 1024 * 1024 ? new Blob() : raw,
              processed: blob,
              settings: {
                schemaVersion: 1,
                id: draftId,
                profile,
                noise,
                neuralStrength,
                requestedBitrate: quality,
                actualBitrate: recorder.audioBitsPerSecond,
                experimental,
                nativeUsed: captured === native,
                masteringApplied: Boolean(studio),
                master: { ...master },
                captureSettings,
                rawStage: "microphone stream after browser capture processing",
                rawMime: raw.type,
                processedMime: blob.type,
                rawBytes: raw.size,
                processedBytes: blob.size,
                loudness: blob !== captured ? loudness : undefined,
                offlineOutputUsed: blob !== captured,
                neuralOutputUsed: neuralStrength > 0 && blob !== captured,
                createdAt: new Date().toISOString(),
              },
            }
            setDiagnostics(diagnostic)
            if (!localScope) try {
              await studioDb.recordings.put({
                id: draftId,
                blob,
                name: "voz-" + draftId + "." + audioExtension(blob),
                lastModified: Date.now(),
                createdAt: Date.now(),
                title: catalogTitle?.trim() || "Gravação de voz",
                location: catalogLocation,
                raw: diagnostic.raw,
                diagnostics: diagnostic.settings,
              })
              void syncStudioAudio().catch(() => undefined)
              await writes
              await deleteVoiceDraft(draftId)
            } catch {
              callbacks.current.onError(
                "Não foi possível salvar no Studio. A recuperação local foi mantida.",
              )
            }
          }
          if (!s.cancelled && blob.size)
            await deliverVoiceRecording({
              blob,
              outputType,
              draftId,
              localScope,
              onPersistRecording,
              onFiles: callbacks.current.onFiles,
              writes,
            })
        } catch {
          callbacks.current.onError(
            "Não foi possível finalizar o áudio. A recuperação local foi mantida.",
          )
        } finally {
          if (session.current === s) release(s)
          setUpdateBlocker("voice-finalizing", false)
          if (mounted.current) setState("idle")
        }
      }
      // The native encoder currently accepts mono PCM only.
      if (experimental && profile !== "music") {
        try {
          const context = s.context ?? new AudioContext()
          s.context = context
          await Promise.race([
            context.resume(),
            new Promise<never>((_, reject) =>
              setTimeout(
                () => reject(new Error("Audio context resume timeout")),
                1500,
              ),
            ),
          ])
          const native = await createNativeVoiceSession(
            context,
            recordingStream,
            quality,
          )
          if (session.current !== s || !mounted.current) {
            native?.cancel()
            return
          }
          s.native = native
        } catch {
          /* Preserve the MediaRecorder path. */
        }
      }
      recorder.start(500)
      try {
        s.rawRecorder?.start(500)
      } catch {
        s.rawRecorder = undefined
      }
      s.native?.start()
      setSeconds(0)
      setPeaks([])
      setState("recording")
      s.timer = setInterval(() => {
        if (recorder.state === "recording") setSeconds((v) => v + 1)
      }, 1000)
      try {
        const context = s.context ?? new AudioContext()
        s.context = context
        const source = context.createMediaStreamSource(recordingStream)
        void context.resume().catch(() => undefined)
        if (context.audioWorklet && typeof AudioWorkletNode !== "undefined") {
          try {
            await context.audioWorklet.addModule(
              new URL("./voice-meter.worklet.js", import.meta.url),
            )
            if (session.current !== s) return
            const meter = new AudioWorkletNode(context, "jardim-voice-meter")
            s.meter = meter
            meter.port.onmessage = (event: MessageEvent<unknown>) => {
              if (
                session.current === s &&
                recorder.state === "recording" &&
                typeof event.data === "number" &&
                Number.isFinite(event.data)
              ) {
                const level = Math.max(0, Math.min(1, event.data))
                appendLevel(level)
                setPeaks((old) => [...old.slice(-47), level])
              }
            }
            source.connect(meter)
            // The processor emits silence, never microphone monitoring.
            meter.connect(context.destination)
            return
          } catch {
            if (session.current !== s) return
          }
        }
        const analyzer = context.createAnalyser()
        analyzer.fftSize = 1024
        source.connect(analyzer)
        const data = new Float32Array(analyzer.fftSize)
        let last = 0
        const sample = (now: number) => {
          if (session.current !== s) return
          if (recorder.state === "recording" && now - last > 80) {
            analyzer.getFloatTimeDomainData(data)
            let sum = 0
            for (const value of data) sum += value * value
            const level = Math.min(1, Math.sqrt(sum / data.length) * 5)
            appendLevel(level)
            setPeaks((old) => [...old.slice(-47), level])
            last = now
          }
          s.frame = requestAnimationFrame(sample)
        }
        s.frame = requestAnimationFrame(sample)
      } catch {
        /* Recording remains available without Web Audio. */
      }
    } catch (cause) {
      if (session.current) release(session.current)
      else {
        stream?.getTracks().forEach((t) => t.stop())
        setUpdateBlocker("voice-recording", false)
      }
      if (mounted.current) {
        setState("idle")
        callbacks.current.onError(String(cause))
      }
    } finally {
      starting.current = false
    }
  }
  function stop(cancel = false) {
    const s = session.current
    if (!s || s.recorder.state === "inactive") return
    s.cancelled = cancel
    setState("stopping")
    s.recorder.stop()
  }
  if (state === "stopping")
    return (
      <motion.div
        layoutId={
          sharedTransition && !reducedMotion && recordingId
            ? "studio-recording-" + recordingId
            : undefined
        }
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        role="status"
        aria-busy="true"
        className="flex min-h-48 basis-full flex-col items-center justify-center gap-4 rounded-2xl bg-muted/20 p-5"
      >
        <style>{`@keyframes jardim-save-wave { 0%,100% { transform:scaleY(.15); opacity:.35 } 50% { transform:scaleY(1); opacity:.9 } } @media(prefers-reduced-motion:reduce){ .jardim-save-bar { animation:none!important; transform:scaleY(.35) } }`}</style>
        <div
          aria-hidden="true"
          className="flex h-16 items-center justify-center gap-[3px]"
        >
          {Array.from({ length: 40 }, (_, i) => (
            <span
              key={i}
              className="jardim-save-bar w-[2px] rounded-full bg-primary"
              style={{
                height: 12 + 36 * Math.sin((Math.PI * (i + 1)) / 41),
                animation: "jardim-save-wave 1.6s ease-in-out infinite",
                animationDelay: `${-i * 0.065}s`,
              }}
            />
          ))}
        </div>
        <span className="text-sm font-medium">Preparando sua gravação…</span>
        <span className="text-xs text-muted-foreground">
          Processando áudio e salvando no dispositivo
        </span>
      </motion.div>
    )
  if (state === "idle")
    return (
      <div className="flex flex-wrap items-center gap-2">
        <div className={compact ? "flex items-center gap-2" : "order-first flex basis-full flex-col items-center gap-4 py-5"}>
          {!compact && <span className="text-4xl font-light tabular-nums tracking-tight">00:00</span>}
          {!compact && <div
            aria-hidden="true"
            className="flex h-12 w-full items-center justify-center gap-[3px]"
          >
            {Array.from({ length: 64 }, (_, i) => (
              <span
                key={i}
                className="h-[2px] w-[2px] rounded-full bg-muted-foreground/40"
              />
            ))}
          </div>}
          <button
            type="button"
            aria-label="Gravar áudio"
            onClick={() => void start()}
            className={compact ? "flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium" : "flex size-16 items-center justify-center rounded-full bg-red-500 text-white ring-4 ring-red-500/15"}
          >
            <Mic className={compact ? "size-4 text-red-500" : "size-7"} />{compact && "Gravar voz"}
          </button>
          {!compact && <span className="text-xs text-muted-foreground">
            {voiceProfiles[profile].label} · {quality / 1000} kbps
          </span>}
        </div>
        {diagnostics && (
          <details className="order-last basis-full rounded-xl bg-muted/20 p-3 text-sm">
            <summary className="cursor-pointer text-muted-foreground">
              Diagnóstico da última gravação
            </summary>
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!diagnostics.raw.size}
                  onClick={() =>
                    downloadVoiceDiagnostic(
                      diagnostics.raw,
                      diagnostics.id +
                        "-raw." +
                        audioExtension(diagnostics.raw),
                    )
                  }
                >
                  Baixar RAW
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadVoiceDiagnostic(
                      diagnostics.processed,
                      diagnostics.id +
                        "-processed." +
                        audioExtension(diagnostics.processed),
                    )
                  }
                >
                  Baixar processado
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadVoiceDiagnostic(
                      new Blob(
                        [JSON.stringify(diagnostics.settings, null, 2)],
                        { type: "application/json" },
                      ),
                      diagnostics.id + "-settings.json",
                    )
                  }
                >
                  Configurações JSON
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                RAW anterior ao DSP do Jardim, mas sujeito aos ajustes do
                microfone do navegador.
              </p>
            </div>
          </details>
        )}
        {recovered.length > 0 && (
          <details className="order-last basis-full rounded-xl bg-muted/20 p-3 text-sm">
            <summary className="cursor-pointer text-muted-foreground">
              Gravações recuperáveis ({recovered.length})
            </summary>
            <div className="mt-3 space-y-2">
              {recovered.map((draft) => (
                <div
                  key={draft.id}
                  className="basis-full rounded border border-border p-2 text-sm"
                >
                  <p>
                    Gravação recuperável ·{" "}
                    {<DisplayDate value={draft.updated} />}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => recover(draft)}
                  >
                    Recuperar áudio
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (window.confirm("Excluir gravação local?"))
                        void deleteVoiceDraft(draft.id)
                          .then(() =>
                            setRecovered((old) =>
                              old.filter((item) => item.id !== draft.id),
                            ),
                          )
                          .catch(() =>
                            onError("Não foi possível excluir a gravação."),
                          )
                    }}
                  >
                    Excluir cópia local
                  </Button>
                </div>
              ))}
            </div>
          </details>
        )}

        <details open={compact ? undefined : true} className={compact ? "basis-full rounded-xl bg-muted/20 px-3 py-2 text-sm" : "basis-full"}>
          <summary className={compact ? "cursor-pointer text-muted-foreground" : "hidden"}>Perfil de áudio · {voiceProfiles[profile].label}</summary>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted/40 p-1" role="group" aria-label="Perfil de áudio">
          {(Object.keys(voiceProfiles) as VoiceProfile[]).map((mode) => (
            <Button
              key={mode}
              type="button"
              size="sm"
              className="rounded-lg"
              variant={profile === mode ? "default" : "ghost"}
              aria-pressed={profile === mode}
              onClick={() => {
                setProfile(mode)
                setQuality(voiceProfiles[mode].bitrate)
              }}
            >
              {voiceProfiles[mode].label}
            </Button>
          ))}
          </div>
        </details>
        <details className="basis-full rounded-xl bg-muted/20 px-3 py-2 text-sm">
          <summary className="cursor-pointer text-muted-foreground">
            Configurações de captura
          </summary>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={noise === "browser"}
                onChange={(e) => setNoise(e.target.checked ? "browser" : "off")}
              />
              Redução de ruído do dispositivo
            </label>
            <label className="flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                disabled={profile === "music"}
                checked={experimental && profile !== "music"}
                onChange={(e) => setExperimental(e.target.checked)}
              />
              WebCodecs (experimental)
            </label>
            <select
              aria-label="Qualidade solicitada"
              className="rounded border border-border bg-background p-1 text-xs"
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
            >
              <option value={64000}>64 kbps</option>
              <option value={128000}>128 kbps</option>
              <option value={192000}>192 kbps</option>
              <option value={256000}>256 kbps</option>
            </select>
          </div>
          {profile !== "music" && (
            <label className="mt-3 flex flex-col gap-1 text-xs">
              Redução neural · {Math.round(neuralStrength * 100)}%
              <input
                type="range"
                min={0}
                max={0.7}
                step={0.05}
                value={neuralStrength}
                onChange={(event) =>
                  setNeuralStrength(Number(event.target.value))
                }
              />
            </label>
          )}
          {profile === "podcast" && (
            <VoiceMasterControls value={master} onChange={setMaster} />
          )}
        </details>
      </div>
    )
  return (
    <div className="basis-full space-y-3 rounded-xl border border-border bg-card p-3">
      <div className="flex justify-between text-sm">
        <span role="status">
          {state === "paused"
            ? "Pausado"
            : state === "starting"
              ? "Abrindo microfone…"
              : "Gravando"}
        </span>
        <span className="tabular-nums">
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
      </div>
      <div
        aria-hidden="true"
        className="flex h-14 items-center justify-center gap-[2px] overflow-hidden"
      >
        {Array.from({ length: 48 }, (_, i) => (
          <span
            key={i}
            className="w-[1.5px] shrink-0 rounded-full bg-primary"
            style={{
              height: Math.max(3, (peaks[i] ?? 0) * 100) + "%",
              opacity: i < peaks.length ? 1 : 0.25,
            }}
          />
        ))}
      </div>
      {dynamics && (
        <div className="space-y-2 rounded-lg bg-muted/30 p-2 text-xs tabular-nums">
          {(
            [
              ["Entrada", dynamics.input],
              ["Saída", dynamics.output],
            ] as const
          ).map(([label, peak]) => (
            <div key={label} className="flex items-center gap-2">
              <span className="w-12">{label}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width:
                      Math.min(
                        100,
                        Math.max(
                          0,
                          ((20 * Math.log10(Math.max(0.001, peak)) + 60) / 60) *
                            100,
                        ),
                      ) + "%",
                  }}
                />
              </div>
              <span>
                {(20 * Math.log10(Math.max(0.001, peak))).toFixed(1)} dBFS
              </span>
            </div>
          ))}
          <div className="flex flex-wrap justify-between gap-2">
            <span>AGC {dynamics.gain.toFixed(1)} dB</span>
            <span>Redução {dynamics.reduction.toFixed(1)} dB</span>
            {dynamics.clipped > 0 && (
              <span role="status" className="text-destructive">
                Entrada saturada
              </span>
            )}
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={state !== "recording" && state !== "paused"}
          onClick={() => {
            const r = session.current?.recorder
            if (r?.state === "recording") {
              r.pause()
              if (session.current?.rawRecorder?.state === "recording")
                session.current.rawRecorder.pause()
              session.current?.native?.pause()
              setState("paused")
            } else if (r?.state === "paused") {
              r.resume()
              if (session.current?.rawRecorder?.state === "paused")
                session.current.rawRecorder.resume()
              session.current?.native?.start()
              setState("recording")
            }
          }}
        >
          {state === "paused" ? <Play /> : <Pause />}
          {state === "paused" ? "Continuar" : "Pausar"}
        </Button>
        <Button
          type="button"
          disabled={state !== "recording" && state !== "paused"}
          onClick={() => stop()}
        >
          <Square /> Finalizar
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={state !== "recording" && state !== "paused"}
          onClick={() => {
            if (window.confirm("Descartar esta gravação?")) stop(true)
          }}
        >
          <X /> Cancelar
        </Button>
      </div>
    </div>
  )
}
