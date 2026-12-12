import { useInsightSettings } from "../../../hooks/useInsightSettings";
import { useMemo, useState } from "react";
import { musicNodes, neighbors } from "../../../utils/music-constellations";
import type { LocalListening } from "../../../utils/music-insights-local";
const labels = {
  mood: "Humor",
  weather: "Clima",
  season: "Estação",
  moonSign: "Lua",
};
export function MusicConstellations({
  rows,
}: {
  rows: readonly LocalListening[];
}) {
  const settings = useInsightSettings();
  const nodes = useMemo(
    () => musicNodes(rows, settings.nodeMin),
    [rows, settings.nodeMin],
  );
  const [selected, setSelected] = useState("");
  const anchor = nodes.find((n) => n.id === selected) ?? nodes[0];
  const matches = useMemo(
    () => (anchor ? neighbors(anchor, nodes, settings) : []),
    [anchor, nodes, settings],
  );
  return (
    <section className="space-y-3 border-t border-border pt-4">
      <h3 className="jardim-editorial text-xl">Constelações musicais</h3>
      <p className="text-xs text-muted-foreground">
        Vizinhanças de músicas ouvidas em contextos parecidos. Não mede
        semelhança sonora.
      </p>
      {!anchor ? (
        <p className="text-sm text-muted-foreground">
          São necessárias mais escutas contextualizadas.
        </p>
      ) : (
        <>
          <label className="block text-sm">
            Música central
            <select
              className="block w-full rounded-lg border border-border bg-background p-2 text-base"
              value={anchor.id}
              onChange={(e) => setSelected(e.target.value)}
            >
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
          </label>
          <svg
            viewBox="0 0 300 220"
            className="w-full rounded-xl border border-border bg-background"
            role="img"
            aria-label="Mapa de proximidade contextual; detalhes na lista abaixo"
          >
            <circle
              cx="150"
              cy="110"
              r="83"
              fill="none"
              stroke="currentColor"
              opacity=".12"
            />
            {matches.map((m, i) => {
              const angle = (i * 2 * Math.PI) / matches.length - Math.PI / 2;
              const radius = 45 + 50 * (1 - m.score);
              const x = 150 + radius * Math.cos(angle),
                y = 110 + radius * Math.sin(angle);
              return (
                <g key={m.node.id}>
                  <line
                    x1="150"
                    y1="110"
                    x2={x}
                    y2={y}
                    stroke="currentColor"
                    opacity=".3"
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r="12"
                    fill="currentColor"
                    opacity=".25"
                  />
                  <text
                    x={x}
                    y={y + 4}
                    textAnchor="middle"
                    fontSize="10"
                    fill="currentColor"
                  >
                    {i + 1}
                  </text>
                </g>
              );
            })}
            <circle cx="150" cy="110" r="18" className="fill-primary" />
            <text
              x="150"
              y="114"
              textAnchor="middle"
              fontSize="10"
              className="fill-primary-foreground"
            >
              DNA
            </text>
          </svg>
          {matches.map((m, i) => (
            <article
              key={m.node.id}
              className="rounded-lg border border-border p-3 space-y-1"
            >
              <button
                type="button"
                className="text-left text-sm font-medium text-primary"
                onClick={() => setSelected(m.node.id)}
              >
                {i + 1}. {m.node.name}
              </button>
              <p className="text-xs">
                {Math.round(m.score * 100)}% sobreposição média · {m.node.count}{" "}
                escutas
              </p>
              {m.evidence.map((e) => (
                <p key={e.dimension} className="text-xs text-muted-foreground">
                  {labels[e.dimension]}: {Math.round(e.overlap * 100)}% ·
                  amostras {e.left}/{e.right}
                </p>
              ))}
            </article>
          ))}
          {!matches.length && (
            <p className="text-sm text-muted-foreground">
              Nenhuma vizinha com evidência suficiente.
            </p>
          )}
        </>
      )}
      <details className="text-xs text-muted-foreground">
        <summary>Como funciona</summary>
        <p>
          Compara distribuições de contexto por sobreposição de probabilidades,
          com pelo menos {settings.nodeMin} registros conhecidos em cada música
          e {settings.sharedMin} dimensões compartilhadas. Mostra até{" "}
          {settings.neighborLimit} vizinhas acima de {settings.similarityMin}%.
          O mapa é uma representação radial, não um agrupamento global nem uma
          medida de causalidade.
        </p>
      </details>
    </section>
  );
}
