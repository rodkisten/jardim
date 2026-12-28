import { MemoryConstellation } from "../../memory/components/MemoryConstellation";
import { SemanticSearch } from "../../../components/SemanticSearch";
import { Search } from "lucide-react";
import { Input } from "@rodkisten/girassol/react";
import { MemoryList } from "../../../features/timeline/components/MemoryList";
import { AudioSearchResults } from "../components/AudioSearchResults";
import { ImageSearchResults } from "../components/ImageSearchResults";
import { LibrarySearchResults } from "../components/LibrarySearchResults";
import { useSearchPage } from "../hooks/useSearchPage";
export function SearchMemories() {
  const {
    preferences,
    state,
    query,
    tag,
    view,
    navigate,
    setQuery,
    matching,
    memories,
    ocr,
    cloudMatches,
    kind,
    library,
    libraryUnavailable,
    audio,
    audioUnavailable,
  } = useSearchPage();
  const libraryOnly =
    kind === "library" || kind === "alexandria" || kind === "bible";
  return (
    <div className="space-y-4">
      <h1 className="jardim-editorial text-2xl">Buscar</h1>
      {tag && (
        <button
          type="button"
          className="min-h-11 rounded-lg border border-border px-3 text-primary"
          onClick={() =>
            void navigate({ search: (old) => ({ ...old, tag: undefined }) })
          }
        >
          #{tag} ×
        </button>
      )}
      <div className="relative">
        <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
        <Input
          className="pl-9"
          aria-label="Buscar no Jardim"
          placeholder="Memórias, imagens, áudios, Alexandria ou Bíblia"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Tipo de resultado">
        {(
          [
            { label: "Tudo", value: undefined },
            { label: "Publicações", value: "publication" },
            { label: "Imagens", value: "image" },
            { label: "Áudios", value: "audio" },
            { label: "Alexandria", value: "alexandria" },
            { label: "Bíblia", value: "bible" },
          ] as const
        ).map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={kind === option.value}
            className="min-h-11 rounded-full border border-border px-4 text-sm aria-pressed:bg-primary/10 aria-pressed:text-primary"
            onClick={() =>
              void navigate({
                search: (old) => ({ ...old, kind: option.value }),
              })
            }
          >
            {option.label}
          </button>
        ))}
      </div>
      {libraryUnavailable && (!kind || libraryOnly) && (
        <p role="status" className="text-sm text-muted-foreground">
          Alexandria e Bíblia indisponíveis nesta pesquisa.
        </p>
      )}
      {audioUnavailable && (!kind || kind === "audio") && (
        <p role="status" className="text-sm text-muted-foreground">
          Transcrições indisponíveis nesta pesquisa.
        </p>
      )}
      {(ocr.complete > 0 || ocr.pending > 0 || ocr.failed > 0) && (
        <div role="status" className="text-xs text-muted-foreground">
          OCR · {ocr.complete} imagens no cache deste dispositivo
          {ocr.pending > 0 && ` · ${ocr.pending} anexos pendentes`}
          {ocr.failed > 0 && (
            <button
              type="button"
              className="ml-2 text-primary underline"
              onClick={() => void ocr.retry().catch(() => undefined)}
            >
              Tentar novamente ({ocr.failed})
            </button>
          )}
        </div>
      )}
      <div className="flex gap-2" aria-label="Visualização">
        <button
          type="button"
          aria-pressed={!view}
          className="min-h-11 rounded-lg border border-border px-3 text-sm aria-pressed:bg-muted"
          onClick={() =>
            void navigate({ search: (old) => ({ ...old, view: undefined }) })
          }
        >
          Lista
        </button>
        <button
          type="button"
          aria-pressed={view === "constellation"}
          className="min-h-11 rounded-lg border border-border px-3 text-sm aria-pressed:bg-muted"
          onClick={() =>
            void navigate({
              search: (old) => ({ ...old, view: "constellation" }),
            })
          }
        >
          Constelação
        </button>
      </div>
      {!libraryOnly && view === "constellation" && (
        <MemoryConstellation
          memories={matching}
          tag={tag}
          onSelect={(next) =>
            void navigate({
              search: (old) => ({
                ...old,
                tag: old.tag === next ? undefined : next,
              }),
            })
          }
        />
      )}
      {preferences.oracle && !tag && !view && !kind && (
        <SemanticSearch
          items={state.memories.map((m) => ({
            id: m.id,
            title: m.title,
            body: m.body,
          }))}
        />
      )}
      {!tag && (!kind || libraryOnly) && (!view || libraryOnly) && (
        <LibrarySearchResults
          hits={library.filter(
            (hit) => !kind || kind === "library" || hit.source === kind,
          )}
          query={query}
        />
      )}
      {(!view || kind === "audio") && (!kind || kind === "audio") && (
        <AudioSearchResults hits={audio} memories={memories} query={query} />
      )}
      {!view && (!kind || kind === "image") && (
        <ImageSearchResults
          memories={memories}
          jobs={ocr.jobs}
          query={query}
          cloudMatches={cloudMatches}
        />
      )}
      {!libraryOnly && kind !== "image" && kind !== "audio" && (
        <MemoryList {...state} memories={memories} />
      )}
    </div>
  );
}
