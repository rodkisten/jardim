import { useState } from "react"
import { AudioLines } from "lucide-react"
import { measureVoicePcm } from "../../media/components/voiceNeural"
type Metrics = NonNullable<Awaited<ReturnType<typeof measureVoicePcm>>>
async function analyze(blob: Blob): Promise<Metrics> {
  const context = new AudioContext({ sampleRate: 48000 })
  try {
    const audio = await context.decodeAudioData(await blob.arrayBuffer())
    if (audio.sampleRate !== 48000 || audio.duration > 600)
      throw new Error("Formato ou duração não suportados")
    const pcm = new Float32Array(audio.length)
    for (let c = 0; c < audio.numberOfChannels; c++) {
      const channel = audio.getChannelData(c)
      for (let i = 0; i < pcm.length; i++)
        pcm[i] = pcm[i]! + channel[i]! / audio.numberOfChannels
    }
    const result = await measureVoicePcm(pcm)
    if (!result) throw new Error("Análise indisponível")
    return result
  } finally {
    await context.close().catch(() => undefined)
  }
}
const format = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : "—")
export function StudioAudioLab({
  processed,
  raw,
}: {
  processed: Blob
  raw?: Blob
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [results, setResults] = useState<{
    processed: Metrics
    raw?: Metrics
  }>()
  return (
    <section className="space-y-4 rounded-2xl border border-border p-4">
      <header className="flex items-center gap-2">
        <AudioLines className="size-5" />
        <h2 className="font-medium">Audio Lab</h2>
      </header>
      <p className="text-xs text-muted-foreground">
        Análise local do sinal mono a 48 kHz. Os arquivos originais não são
        alterados.
      </p>
      <button
        type="button"
        disabled={busy}
        className="rounded-lg border border-border px-3 py-2 text-sm"
        onClick={async () => {
          setBusy(true)
          setError(false)
          try {
            const output = await analyze(processed)
            const input = raw?.size
              ? await analyze(raw).catch(() => undefined)
              : undefined
            setResults({ processed: output, raw: input })
          } catch {
            setError(true)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? "Analisando áudio…" : "Medir qualidade do áudio"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível decodificar ou analisar o áudio.
        </p>
      )}
      {results && (
        <div className="grid grid-cols-2 gap-2" aria-live="polite">
          {(
            [
              ["Processado", results.processed],
              ["RAW", results.raw],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="space-y-2 rounded-xl bg-muted/30 p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              {value ? (
                <>
                  <p className="text-xl font-semibold tabular-nums">
                    {format(value.lufs)}{" "}
                    <span className="text-xs font-normal">LUFS</span>
                  </p>
                  <p className="text-sm tabular-nums">
                    {format(value.estimatedDbtp)} dBTP estimado
                  </p>
                  <p className="text-xs">
                    Piso P10: {format(value.activity.floorDb ?? NaN)} dBFS
                  </p>
                  <p className="text-xs">
                    Contraste P90/P10:{" "}
                    {format(value.activity.contrastDb ?? NaN)} dB
                  </p>
                  <p className="text-xs">
                    Atividade energética: {format(value.activity.activePercent)}
                    %
                  </p>
                  <p className="text-xs">
                    Fala neural:{" "}
                    {value.neural
                      ? format(value.neural.speechPercent) + "%"
                      : "Indisponível"}
                  </p>
                </>
              ) : (
                <p className="text-xs">Indisponível</p>
              )}
            </div>
          ))}
          <div className="col-span-2 space-y-3 border-t border-border pt-3">
            <h3 className="text-sm font-medium">Distribuição espectral</h3>
            <p className="text-xs text-muted-foreground">
              RAW (cinza) · Processado (cor do tema)
            </p>
            {[
              "0–100 Hz",
              "100–300 Hz",
              "300–1k Hz",
              "1–3,4k Hz",
              "3,4–8k Hz",
              "8–24k Hz",
            ].map((label, i) => (
              <div key={label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span>{label}</span>
                  <span>{results.processed.spectrum[i]?.toFixed(1)}%</span>
                </div>
                {results.raw && (
                  <div className="h-1 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-muted-foreground/60"
                      style={{ width: results.raw.spectrum[i] + "%" }}
                    />
                  </div>
                )}
                <div className="h-1.5 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: results.processed.spectrum[i] + "%" }}
                  />
                </div>
              </div>
            ))}
          </div>
          <p className="col-span-2 text-xs text-muted-foreground">
            Atividade e contraste são estimativas energéticas, não VAD neural ou
            SNR calibrado. Referência Podcast: −16 LUFS. Pico interpolado 4×,
            não certificado.
          </p>
        </div>
      )}
    </section>
  )
}
