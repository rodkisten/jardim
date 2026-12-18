import { GardenPageHeader } from "@rodkisten/girassol/react"
import { useNavigate, useSearch } from "@tanstack/react-router"
import { Button } from "@rodkisten/girassol/react"
import { MusicInsights } from "../components/MusicInsights"
import { useListeningSummary } from "../hooks/useListeningSummary"
import { ListeningOverview } from "../components/ListeningOverview"
export function Insights() {
  const { rows, summary } = useListeningSummary()
  const { tab = "overview" } = useSearch({ from: "/insights" })
  const navigate = useNavigate({ from: "/insights" })
  const setTab = (value: "overview" | "music") =>
    void navigate({ search: { tab: value === "music" ? value : undefined } })

  return (
    <div className="space-y-4">
      <GardenPageHeader
        title="Insights"
        category="Os padrões da sua vida"
        description="Explore o que você ouve e os contextos que acompanham suas escutas."
      />
      <div className="flex gap-2" aria-label="Seções de Insights">
        <Button
          type="button"
          variant={tab === "overview" ? "default" : "outline"}
          onClick={() => setTab("overview")}
        >
          Visão geral
        </Button>
        <Button
          type="button"
          variant={tab === "music" ? "default" : "outline"}
          onClick={() => setTab("music")}
        >
          Música
        </Button>
      </div>
      {tab === "music" ? (
        <MusicInsights />
      ) : rows === undefined ? (
        <p role="status">Carregando histórico local…</p>
      ) : (
        <ListeningOverview summary={summary} setTab={setTab} />
      )}
      <p className="text-xs text-muted-foreground">
        Dados neste navegador. Desativar o módulo não apaga o histórico. Sem
        sincronização com Neon.
      </p>
    </div>
  )
}
