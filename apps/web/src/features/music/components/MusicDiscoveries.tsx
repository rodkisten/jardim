import { useInsightSettings } from "../../../hooks/useInsightSettings";
import { useMemo, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { discoverMusic } from "../../../utils/music-discoveries";
import type { LocalListening } from "../../../utils/music-insights-local";
const labels = {
  mood: "Humor",
  weather: "Clima",
  season: "Estação",
  moonSign: "Lua",
};
export function MusicDiscoveries({
  rows,
}: {
  rows: readonly LocalListening[];
}) {
  const settings = useInsightSettings();
  const discoveries = useMemo(
    () => discoverMusic(rows, settings),
    [rows, settings],
  );
  const [kind, setKind] = useState<"all" | "artist" | "track">("all"),
    [limit, setLimit] = useState(6);
  const visible = discoveries.filter((d) => kind === "all" || d.kind === kind);
  return (
    <section className="space-y-3 border-t border-border pt-4">
      <h3 className="jardim-editorial text-xl">Descobertas</h3>
      <p className="text-xs text-muted-foreground">
        Associações exploratórias entre suas escutas e os contextos conhecidos.
        Não indicam causalidade nem previsão.
      </p>
      <div className="flex flex-wrap gap-2">
        {(["all", "artist", "track"] as const).map((k) => (
          <Button
            key={k}
            type="button"
            size="sm"
            variant={kind === k ? "default" : "outline"}
            onClick={() => {
              setKind(k);
              setLimit(6);
            }}
          >
            {k === "all" ? "Todas" : k === "artist" ? "Artistas" : "Músicas"}
          </Button>
        ))}
      </div>
      {visible.slice(0, limit).map((d) => (
        <article
          key={d.id}
          className="space-y-2 rounded-xl border border-border bg-card p-3"
        >
          <p className="text-xs text-muted-foreground">
            {labels[d.dimension]} · {d.kind === "artist" ? "Artista" : "Música"}
          </p>
          <h4 className="font-medium">{d.name}</h4>
          <p className="text-sm">
            {d.value} · <strong>{d.lift.toFixed(1)}×</strong> frequência
            relativa
          </p>
          {[
            {
              label: "Seleção",
              share: d.share,
              count: d.count,
              total: d.known,
            },
            {
              label: "Outras escutas",
              share: d.baselineShare,
              count: d.otherCount,
              total: d.otherKnown,
            },
          ].map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span>{item.label}</span>
                <span>
                  {item.count}/{item.total} · {Math.round(item.share * 100)}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted">
                <div
                  className="h-2 rounded-full bg-primary"
                  style={{ width: item.share * 100 + "%" }}
                />
              </div>
            </div>
          ))}
        </article>
      ))}
      {!visible.length && (
        <p className="rounded-xl border border-border p-3 text-sm text-muted-foreground">
          Ainda não há associações com evidência suficiente. Importe mais
          escutas ou habilite o cruzamento contextual acima.
        </p>
      )}
      {visible.length > limit && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setLimit((n) => n + 6)}
        >
          Mostrar mais
        </Button>
      )}
      <details className="text-xs text-muted-foreground">
        <summary>Como calculamos</summary>
        <p>
          Comparamos cada entidade com as demais escutas com contexto conhecido.
          Exigimos {settings.entityMin} escutas da entidade,{" "}
          {settings.baselineMin} externas, {settings.contextMin} ocorrências do
          contexto em cada grupo, diferença de {settings.differenceMin} pontos
          percentuais e razão mínima de {settings.liftMin}. São heurísticas, não
          testes de significância; múltiplas comparações podem produzir
          coincidências.
        </p>
      </details>
    </section>
  );
}
