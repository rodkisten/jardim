import { useMemo } from "react";
import type { Memory } from "@rodkisten/jardim-contracts";
import { constellation } from "../../../utils/constellation";

export function MemoryConstellation({
  memories,
  tag,
  onSelect,
}: {
  memories: readonly Memory[];
  tag?: string;
  onSelect: (tag: string) => void;
}) {
  const graph = useMemo(() => constellation(memories, tag), [memories, tag]);
  const positions = graph.nodes.map((node, i) => {
    const center = !!tag && node.tag === tag;
    const ringCount =
      graph.nodes.length -
      (tag && graph.nodes.some((n) => n.tag === tag) ? 1 : 0);
    const angle =
      ((i - (tag && graph.nodes[0]?.tag === tag ? 1 : 0)) * 2 * Math.PI) /
        Math.max(1, ringCount) -
      Math.PI / 2;
    return {
      ...node,
      x: center ? 160 : 160 + 112 * Math.cos(angle),
      y: center ? 145 : 145 + 108 * Math.sin(angle),
    };
  });
  const byTag = new Map(positions.map((n) => [n.tag, n]));
  if (!positions.length)
    return (
      <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
        Adicione hashtags às memórias para descobrir conexões.
      </p>
    );
  return (
    <section
      aria-label="Constelação de memórias"
      className="space-y-3 rounded-2xl border border-border bg-card/40 p-3"
    >
      <div>
        <h2 className="jardim-editorial text-lg">Constelação</h2>
        <p className="text-xs text-muted-foreground">
          {positions.length} de {graph.totalTags} temas · conexões por memórias
          compartilhadas
        </p>
      </div>
      <svg
        viewBox="0 0 320 290"
        className="mx-auto w-full max-w-md"
        aria-hidden="true"
      >
        <circle
          cx="160"
          cy="145"
          r="108"
          fill="none"
          stroke="currentColor"
          opacity=".08"
        />
        {graph.edges.map((edge) => {
          const a = byTag.get(edge.a)!,
            b = byTag.get(edge.b)!;
          return (
            <line
              key={JSON.stringify([edge.a, edge.b])}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="currentColor"
              className="text-primary motion-safe:transition-opacity motion-safe:duration-300"
              opacity={tag && edge.a !== tag && edge.b !== tag ? 0.12 : 0.5}
              strokeWidth={Math.min(5, 1 + Math.log2(edge.count))}
            />
          );
        })}
        {positions.map((n) => (
          <g
            key={n.tag}
            onClick={() => onSelect(n.tag)}
            className="cursor-pointer"
          >
            <title>
              #{n.tag}: {n.count} memórias
            </title>
            <circle cx={n.x} cy={n.y} r="21" fill="transparent" />
            <circle
              cx={n.x}
              cy={n.y}
              r={Math.min(17, 7 + Math.sqrt(n.count) * 2)}
              className={n.tag === tag ? "fill-primary" : "fill-primary/40"}
              stroke="currentColor"
              strokeWidth="1"
            />
            <text
              x={n.x}
              y={n.y + 3}
              textAnchor="middle"
              fontSize="9"
              className="fill-foreground"
            >
              {n.count}
            </text>
            <text
              x={n.x}
              y={n.y + 27}
              textAnchor="middle"
              fontSize="8"
              className="fill-muted-foreground"
            >
              {n.tag.length > 12 ? n.tag.slice(0, 11) + "…" : n.tag}
            </text>
          </g>
        ))}
      </svg>
      <div className="flex flex-wrap gap-2">
        {positions.map((n) => (
          <button
            key={n.tag}
            type="button"
            aria-pressed={tag === n.tag}
            onClick={() => onSelect(n.tag)}
            className="min-h-11 rounded-lg border border-border px-3 text-sm aria-pressed:border-primary aria-pressed:bg-primary/10"
          >
            #{n.tag}{" "}
            <span className="text-xs text-muted-foreground">{n.count}</span>
          </button>
        ))}
      </div>
      {tag && (
        <div className="space-y-1">
          <h3 className="text-xs font-medium text-muted-foreground">
            Temas relacionados
          </h3>
          {graph.edges
            .filter((e) => e.a === tag || e.b === tag)
            .map((e) => (
              <button
                key={JSON.stringify([e.a, e.b])}
                type="button"
                onClick={() => onSelect(e.a === tag ? e.b : e.a)}
                className="flex min-h-11 w-full items-center justify-between rounded-lg px-2 text-sm hover:bg-muted"
              >
                <span>#{e.a === tag ? e.b : e.a}</span>
                <span className="text-xs text-muted-foreground">
                  {e.count} em comum
                </span>
              </button>
            ))}
        </div>
      )}
    </section>
  );
}
