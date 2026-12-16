import { useEffect, useState } from "react"
import { Link } from "@tanstack/react-router"
import { useLiveQuery } from "dexie-react-hooks"
import { ChevronLeft, MapPin } from "lucide-react"
import { VoicePlayer } from "../../../components/VoicePlayer"
import { draftMediaId } from "../../../utils/composer-cloud-media"
import { StudioMasterLab } from "../components/StudioMasterLab"
import { StudioAudioLab } from "../components/StudioAudioLab"
import { studioDb } from "../studio-store"
import {
  audioExtension,
  downloadVoiceDiagnostic,
} from "../../media/components/voiceDiagnostics"
import { exportVoiceAnalysis } from "../../media/components/voiceAnalysisExport"

export function StudioDetail({ id }: { id: string }) {
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState(false)
  const recording = useLiveQuery(() => studioDb.recordings.get(id), [id], null)
  const [source, setSource] = useState<{
    blob: Blob
    url: string
    id: string
  }>()
  useEffect(() => {
    if (!recording) return
    const blob = recording.blob
    const url = URL.createObjectURL(blob)
    let active = true
    void draftMediaId(blob)
      .then((mediaId) => {
        if (active) setSource({ blob, url, id: mediaId })
      })
      .catch(() => {
        if (active) setSource({ blob, url, id })
      })
    return () => {
      active = false
      URL.revokeObjectURL(url)
    }
  }, [recording?.blob, id])
  return (
    <section className="mx-auto max-w-2xl space-y-8 px-2 pb-24">
      <Link
        to="/studio"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground"
      >
        <ChevronLeft className="size-4" /> Biblioteca
      </Link>
      {recording === null ? (
        <p role="status">Carregando…</p>
      ) : !recording ? (
        <p>Gravação não encontrada neste dispositivo.</p>
      ) : (
        <>
          <header className="space-y-3">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              {new Date(recording.createdAt).toLocaleString("pt-BR")}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">
              {recording.title}
            </h1>
            {recording.location && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <MapPin className="size-4" /> Localização registrada
              </p>
            )}
          </header>
          {source?.blob === recording.blob && (
            <VoicePlayer id={source.id} url={source.url} variant="immersive" />
          )}
          <StudioAudioLab
            key={id}
            processed={recording.blob}
            raw={recording.raw}
          />
          <StudioMasterLab
            key={id + "-master"}
            id={id}
            raw={recording.raw}
            processed={recording.blob}
          />
          <button
            type="button"
            disabled={exporting}
            className="rounded-xl border border-border px-4 py-3 text-sm font-medium"
            onClick={async () => {
              setExporting(true)
              setExportError(false)
              try {
                await exportVoiceAnalysis(
                  id,
                  recording.blob,
                  recording.raw,
                  recording.diagnostics,
                )
              } catch {
                setExportError(true)
              } finally {
                setExporting(false)
              }
            }}
          >
            {exporting ? "Preparando ZIP…" : "Exportar para análise"}
          </button>
          {exportError && (
            <p role="alert" className="text-sm text-destructive">
              Não foi possível exportar. Tente novamente.
            </p>
          )}
          <details className="border-t border-border pt-4">
            <summary className="cursor-pointer text-sm">
              Arquivos e diagnóstico
            </summary>
            <div className="mt-4 flex flex-wrap gap-4 text-sm">
              <button
                type="button"
                onClick={() =>
                  downloadVoiceDiagnostic(
                    recording.blob,
                    id + "-processed." + audioExtension(recording.blob),
                  )
                }
              >
                Baixar áudio
              </button>
              {recording.raw?.size ? (
                <button
                  type="button"
                  onClick={() => {
                    if (recording.raw)
                      downloadVoiceDiagnostic(
                        recording.raw,
                        id + "-raw." + audioExtension(recording.raw),
                      )
                  }}
                >
                  RAW
                </button>
              ) : null}
              {recording.diagnostics && (
                <button
                  type="button"
                  onClick={() =>
                    downloadVoiceDiagnostic(
                      new Blob(
                        [JSON.stringify(recording.diagnostics, null, 2)],
                        { type: "application/json" },
                      ),
                      id + "-settings.json",
                    )
                  }
                >
                  JSON
                </button>
              )}
            </div>
          </details>
        </>
      )}
    </section>
  )
}
