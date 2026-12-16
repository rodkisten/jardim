import { useEffect, useState } from "react"
import { LayoutGroup, motion, useReducedMotion } from "motion/react"
import { Link } from "@tanstack/react-router"
import { useLiveQuery } from "dexie-react-hooks"
import { AudioLines, MapPin, Search } from "lucide-react"
import { Button } from "@rodkisten/girassol/react"
import { VoiceRecorder } from "../../media/components/VoiceRecorder"
import { MediaPreview } from "../../media/components/MediaPreview"
import { studioDb, type StudioLocation } from "../studio-store"
import { syncStudioAudio } from "../studio-sync"
import {
  audioExtension,
  downloadVoiceDiagnostic,
} from "../../media/components/voiceDiagnostics"

export function Studio() {
  const reducedMotion = useReducedMotion()
  const [title, setTitle] = useState("")
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<"recent" | "oldest">("recent")
  const [location, setLocation] = useState<StudioLocation>()
  const [error, setError] = useState("")
  const recordings =
    useLiveQuery(
      () => studioDb.recordings.orderBy("createdAt").reverse().toArray(),
      [],
    ) ?? []
  useEffect(() => {
    const sync = () => {
      void syncStudioAudio().catch(() => undefined)
    }
    sync()
    window.addEventListener("online", sync)
    const timer = window.setInterval(sync, 30000)
    return () => {
      window.removeEventListener("online", sync)
      window.clearInterval(timer)
    }
  }, [])
  function locate() {
    if (!navigator.geolocation) {
      setError("Localização indisponível.")
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
        })
      },
      () => setError("Não foi possível obter a localização."),
      { timeout: 10000, maximumAge: 0 },
    )
  }
  async function save(files: File[]) {
    try {
      // Finalized recordings are already saved by the shared recorder.
      // Recovered recordings still need an independent catalog entry.
      for (const file of files) {
        if (!file.type.startsWith("audio/")) continue
        const existing = await studioDb.recordings
          .where("createdAt")
          .above(Date.now() - 60000)
          .toArray()
        const { draftMediaId } =
          await import("../../../utils/composer-cloud-media")
        const hash = await draftMediaId(file)
        if (
          (
            await Promise.all(existing.map((r) => draftMediaId(r.blob)))
          ).includes(hash)
        )
          continue
        await studioDb.recordings.add({
          id: crypto.randomUUID(),
          blob: file,
          name: file.name,
          lastModified: file.lastModified,
          title: title.trim() || "Gravação de voz",
          createdAt: Date.now(),
          location,
        })
      }
      setTitle("")
      setLocation(undefined)
      setError("")
    } catch {
      setError("Não foi possível salvar no catálogo local.")
    }
  }
  return (
    <LayoutGroup id="studio">
      <section className="mx-auto max-w-2xl space-y-6 pb-24">
        <header className="space-y-2">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Jardim / Studio
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">Estúdio.</h1>
          <p className="text-sm text-muted-foreground">
            Um lugar para guardar sua voz.
          </p>
        </header>
        <div className="relative space-y-4 overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 text-primary">
            <AudioLines className="size-5" />
            <span className="text-xs font-medium uppercase tracking-widest">
              Nova sessão
            </span>
          </div>
          <input
            aria-label="Título da gravação"
            placeholder="Título opcional"
            value={title}
            maxLength={160}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl bg-muted/40 p-3 text-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={locate}>
              <MapPin className="size-4" />
              {location ? "Localização adicionada" : "Adicionar localização"}
            </Button>
            {location && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setLocation(undefined)}
              >
                Remover
              </Button>
            )}
          </div>
          <VoiceRecorder
            sharedTransition
            catalogTitle={title}
            catalogLocation={location}
            onFiles={(files) => void save(files)}
            onError={setError}
            onFallback={() => setError("Microfone indisponível.")}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-medium">Minha biblioteca</h2>
              <p className="text-xs text-muted-foreground">
                {recordings.length} gravações · neste dispositivo
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                setSort((s) => (s === "recent" ? "oldest" : "recent"))
              }
            >
              {sort === "recent" ? "Recentes" : "Antigas"}
            </Button>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-border p-3">
            <Search className="size-4" />
            <input
              aria-label="Buscar gravações"
              placeholder="Buscar pelo título"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm"
            />
          </label>
          {(sort === "recent" ? recordings : [...recordings].reverse())
            .filter((r) =>
              r.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
            )
            .map((r) => (
              <motion.article
                key={r.id}
                layoutId={
                  reducedMotion ? undefined : "studio-recording-" + r.id
                }
                layout={!reducedMotion}
                initial={
                  reducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-2 rounded-2xl border border-border bg-card p-3"
              >
                <h3 className="font-medium">
                  <Link
                    to="/studio/$id"
                    params={{ id: r.id }}
                    className="block hover:underline"
                  >
                    {r.title}
                  </Link>
                </h3>
                <p className="text-xs text-muted-foreground">
                  {new Date(r.createdAt).toLocaleString("pt-BR")}
                  {r.location ? " · Localização registrada" : ""}
                </p>
                <MediaPreview attachment={r} />
                <details className="text-xs text-muted-foreground">
                  <summary className="cursor-pointer">
                    Opções da gravação
                  </summary>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.raw?.size ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          downloadVoiceDiagnostic(
                            r.raw!,
                            r.id + "-raw." + audioExtension(r.raw!),
                          )
                        }
                      >
                        RAW
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        downloadVoiceDiagnostic(
                          r.blob,
                          r.id + "-processed." + audioExtension(r.blob),
                        )
                      }
                    >
                      Baixar áudio
                    </Button>
                    {r.diagnostics && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          downloadVoiceDiagnostic(
                            new Blob([JSON.stringify(r.diagnostics, null, 2)], {
                              type: "application/json",
                            }),
                            r.id + "-settings.json",
                          )
                        }
                      >
                        JSON
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (
                          window.confirm(
                            "Excluir esta gravação do catálogo local?",
                          )
                        )
                          void studioDb.recordings
                            .delete(r.id)
                            .catch(() => setError("Não foi possível excluir."))
                      }}
                    >
                      Excluir
                    </Button>
                  </div>
                </details>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {r.mediaId ? "Áudio enviado" : "Aguardando sincronização"}
                  </span>
                </div>
              </motion.article>
            ))}
          {!recordings.length && (
            <p className="text-sm text-muted-foreground">
              Suas gravações aparecerão aqui. Catálogo local neste dispositivo.
            </p>
          )}
        </div>
      </section>
    </LayoutGroup>
  )
}
