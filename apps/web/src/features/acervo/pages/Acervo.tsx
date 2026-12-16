import { GardenPageHeader } from "@rodkisten/girassol/react"
import { SurfacePanels } from "../../../components/SurfacePanels"
import { CultureDiscovery } from "../components/CultureDiscovery"
import { Link } from "@tanstack/react-router"
import { ArrowUpRight } from "lucide-react"
import { DimensionNotes } from "../../faith/components/DimensionNotes"
import { useMemories } from "../../../hooks/useMemories"
import { MemoryList } from "../../../features/timeline/components/MemoryList"

const kinds = [
  "filme",
  "série",
  "livro",
  "música",
  "podcast",
  "arte",
  "artigo",
  "vídeo",
] as const
export function Acervo() {
  return <AcervoContent />
}
export function AcervoContent({
  header,
}: {
  header?: import("react").ReactNode
}) {
  const state = useMemories()
  const imported = state.memories.filter(
    (m) => m.tags.includes("spotify") && !m.tags.includes("cultura"),
  )
  return (
    <div className="space-y-6">
      {header ?? (
        <GardenPageHeader
          title="Acervo"
          category="Cultura e descobertas"
          description="Uma coleção daquilo que despertou sua curiosidade."
        />
      )}
      <SurfacePanels
        surface="acervo"
        labels={{
          integrations: "Integrações",
          discovery: "Descobertas",
          notes: "Anotações",
          history: "Histórico Spotify",
        }}
        panels={{
          integrations: (
            <Link
              to="/integrations"
              className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex-1">
                <h2 className="jardim-editorial text-xl">
                  Descobrir e importar
                </h2>
                <p className="text-sm text-muted-foreground">
                  Buscar filmes e séries no TMDB, conectar Spotify ou importar
                  histórico.
                </p>
              </div>
              <ArrowUpRight className="size-5" />
            </Link>
          ),
          discovery: <CultureDiscovery />,
          notes: <DimensionNotes dimension="cultura" kinds={kinds} />,
          history: (
            <section className="space-y-3">
              <h2 className="jardim-editorial text-2xl">Histórico Spotify</h2>
              <MemoryList {...state} memories={imported} />
            </section>
          ),
        }}
      />
    </div>
  )
}
