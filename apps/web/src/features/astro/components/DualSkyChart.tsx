import { useState } from "react";
import { glyphs } from "../../../utils/astro-engine";
import {
  type SkyResult,
  type crossAspects,
} from "../../../utils/astro-providers";
type Props = {
  left: SkyResult;
  right: SkyResult;
  aspects: ReturnType<typeof crossAspects>;
  leftLabel: string;
  rightLabel: string;
};
const point = (degree: number, r: number) => ({
  x: 180 + r * Math.cos(((180 - degree) * Math.PI) / 180),
  y: 180 + r * Math.sin(((180 - degree) * Math.PI) / 180),
});
export function DualSkyChart({
  left,
  right,
  aspects,
  leftLabel,
  rightLabel,
}: Props) {
  const [selected, setSelected] = useState<{
      side: "left" | "right";
      name: string;
    } | null>(null),
    [show, setShow] = useState(true);
  const filtered = aspects.filter(
    (a) =>
      !selected || (selected.side === "left" ? a.a : a.b) === selected.name,
  );
  const groups = [
    {
      side: "left" as const,
      sky: left,
      label: leftLabel,
      color: "#c4a5f5",
      radius: 112,
    },
    {
      side: "right" as const,
      sky: right,
      label: rightLabel,
      color: "#f0a8cb",
      radius: 80,
    },
  ];
  return (
    <div className="space-y-3">
      <svg
        viewBox="0 0 360 360"
        className="mx-auto w-full max-w-md"
        role="img"
        aria-label="Roda dupla de posições zodiacais"
      >
        <circle cx="180" cy="180" r="172" fill="#171320" stroke="#8b5cf6" />
        {[145, 112, 80].map((r) => (
          <circle
            key={r}
            cx="180"
            cy="180"
            r={r}
            fill="none"
            stroke="#69518a"
          />
        ))}
        {glyphs.map((g, i) => {
          const a = point(i * 30, 145),
            b = point(i * 30, 172),
            c = point(i * 30 + 15, 158);
          return (
            <g key={g}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#69518a" />
              <text
                x={c.x}
                y={c.y + 5}
                textAnchor="middle"
                fontSize="17"
                fill="#c4a5f5"
              >
                {g}
              </text>
            </g>
          );
        })}
        {show &&
          filtered.map((a) => {
            const p = point(a.from, 112),
              q = point(a.to, 80);
            return (
              <line
                key={a.a + a.b + a.name}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                stroke={a.color}
                opacity={selected ? 0.85 : 0.35}
              />
            );
          })}
        {groups.map((g) =>
          g.sky.positions.map((p, i) => {
            const exact = point(p.longitude, g.radius),
              label = point(p.longitude, g.radius + ((i % 3) - 1) * 12);
            return (
              <g key={g.side + p.name}>
                <line
                  x1={exact.x}
                  y1={exact.y}
                  x2={label.x}
                  y2={label.y}
                  stroke={g.color}
                />
                <circle cx={exact.x} cy={exact.y} r="2" fill={g.color} />
                <circle
                  cx={label.x}
                  cy={label.y}
                  r="10"
                  fill="#302143"
                  stroke={
                    selected?.side === g.side && selected.name === p.name
                      ? g.color
                      : "none"
                  }
                />
                <text
                  x={label.x}
                  y={label.y + 5}
                  textAnchor="middle"
                  fill={g.color}
                  fontSize="15"
                >
                  {p.glyph}
                </text>
              </g>
            );
          }),
        )}
      </svg>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={show}
          onChange={(e) => setShow(e.target.checked)}
        />
        Mostrar linhas de aspectos
      </label>
      {groups.map((g) => (
        <div key={g.side}>
          <h3 className="mb-1 text-sm font-semibold" style={{ color: g.color }}>
            {g.label}
          </h3>
          <div className="flex flex-wrap gap-1">
            {g.sky.positions.map((p) => (
              <button
                type="button"
                key={p.name}
                aria-label={g.label + " " + p.name}
                aria-pressed={
                  selected?.side === g.side && selected.name === p.name
                }
                onClick={() =>
                  setSelected((old) =>
                    old?.side === g.side && old.name === p.name
                      ? null
                      : { side: g.side, name: p.name },
                  )
                }
                className="rounded-lg border border-violet-400/30 px-2 py-1 text-sm aria-pressed:bg-violet-500/30"
                style={{ color: g.color }}
              >
                {p.glyph} {p.degree.toFixed(0)}°
              </button>
            ))}
          </div>
        </div>
      ))}
      {selected && (
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="text-xs underline"
          >
            Limpar seleção · {selected.name}
          </button>
          {filtered.map((a) => (
            <p key={a.a + a.b + a.name} className="text-xs">
              {a.glyph} {a.a} × {a.b} · {a.name} · {a.deviation.toFixed(1)}°
            </p>
          ))}
          {!filtered.length && (
            <p className="text-xs">Nenhum aspecto dentro dos orbes.</p>
          )}
        </div>
      )}
      <p className="text-xs">
        Roda tropical geocêntrica; sem sobreposição de casas.
      </p>
    </div>
  );
}
