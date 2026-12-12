import { AstroIcon, planetIcon, aspectIcon } from "./AstroIcon";
import { natalAxes } from "../../../utils/astro-houses";
import "../sky-chart.css";
import { AtlasInterpretation, type AtlasTarget } from "./AtlasInterpretation";
import { relatedTargets } from "../../../utils/astro-connections";
import { Orbit, House, Network, Flame, Compass, Sparkles } from "lucide-react";
import { planetRadii } from "../../../utils/planet-layout";
import { AstroAlchemy } from "./AstroAlchemy";
import { useSkyChartNavigation } from "../hooks/useSkyChartNavigation";
import { useEffect, useRef, useMemo } from "react";
import { calculateSky, glyphs, signs } from "../../../utils/astro-engine";
export function SkyChart({
  instant,
  latitude,
  longitude,
  natal = false,
  chartId,
}: {
  instant: string;
  latitude?: number | null;
  longitude?: number | null;
  natal?: boolean;
  chartId?: string;
}) {
  const {
    navigate,
    target,
    system,
    selected,
    setTarget,
    setSystem,
    showAspects,
    setShowAspects,
    tab,
  } = useSkyChartNavigation(natal, chartId);
  const sheet = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = sheet.current;
    if (!el) return;
    if (target && !el.open) el.showModal();
    else if (!target && el.open) el.close();
  }, [!!target, instant]);
  const result = useMemo(() => {
    try {
      return { sky: calculateSky(instant), error: "" };
    } catch (e) {
      return {
        sky: null,
        error: e instanceof Error ? e.message : "Cálculo indisponível",
      };
    }
  }, [instant]);
  if (!result.sky) return <p role="alert">{result.error}</p>;
  const { positions, phase, illumination, aspects } = result.sky;
  const axes =
    latitude != null && longitude != null
      ? natalAxes(instant, latitude, longitude, system)
      : null;
  const point = (deg: number, r: number) => ({
    x: 150 + r * Math.cos(((180 - deg + (axes?.asc ?? 0)) * Math.PI) / 180),
    y: 150 + r * Math.sin(((180 - deg + (axes?.asc ?? 0)) * Math.PI) / 180),
  });
  const radii = planetRadii(positions);
  const active = positions.find((p) => p.name === selected);
  const toggle = (name: string) => {
    setTarget(selected === name ? undefined : { kind: "planet", label: name });
  };
  const choose = (kind: AtlasTarget["kind"], label: string) => {
    setTarget({ kind, label });
  };
  const atlasButton = (
    kind: AtlasTarget["kind"],
    label: string,
    detail?: string,
  ) => (
    <button
      key={kind + label}
      type="button"
      aria-pressed={target?.kind === kind && target.label === label}
      className="min-h-11 rounded-xl border border-border p-2 text-left text-sm aria-pressed:border-primary aria-pressed:bg-muted"
      onClick={() => choose(kind, label)}
    >
      {label}
      {detail && (
        <span className="block text-xs text-muted-foreground">{detail}</span>
      )}
    </button>
  );
  return (
    <div className="sky-explorer space-y-3">
      <svg
        viewBox="0 0 300 300"
        className="mx-auto w-full max-w-sm"
        role="group"
        aria-label="Posições planetárias geocêntricas"
      >
        <circle cx="150" cy="150" r="140" className="sky-disc" />
        <circle cx="150" cy="150" r="112" fill="none" stroke="var(--border)" />
        <circle cx="150" cy="150" r="83" className="sky-guide" />
        <circle cx="150" cy="150" r="56" className="sky-guide" />
        <circle cx="150" cy="150" r="29" className="sky-guide" />
        {glyphs.map((g, i) => {
          const a = point(i * 30, 112),
            b = point(i * 30, 140),
            c = point(i * 30 + 15, 126);
          return (
            <g
              key={g}
              role="button"
              tabIndex={0}
              aria-label={signs[i]}
              className="sky-planet"
              onClick={() => choose("sign", signs[i])}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  choose("sign", signs[i]);
                }
              }}
            >
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#8b5cf6" />
              <circle cx={c.x} cy={c.y} r="15" className="sky-sign-hit" />
              <text
                x={c.x}
                y={c.y + 5}
                textAnchor="middle"
                fill="var(--jardim-brand-readable)"
                fontSize="16"
              >
                {g + "\uFE0E"}
              </text>
            </g>
          );
        })}
        {axes &&
          axes.cusps.map((c, i) => {
            const a = point(c, 90),
              b = point(c, 105),
              m = point(c + 15, 97);
            return (
              <g
                key={i}
                role="button"
                tabIndex={0}
                aria-label={"Casa " + (i + 1)}
                className="sky-planet"
                onClick={() => choose("house", "Casa " + (i + 1))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    choose("house", "Casa " + (i + 1));
                  }
                }}
              >
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="var(--jardim-brand-readable)"
                />
                <circle cx={m.x} cy={m.y} r="12" className="sky-sign-hit" />
                <text
                  x={m.x}
                  y={m.y + 3}
                  fill="var(--jardim-brand-readable)"
                  textAnchor="middle"
                  fontSize="9"
                >
                  {i + 1}
                </text>
              </g>
            );
          })}
        {axes &&
          (
            [
              ["AC", axes.asc],
              ["MC", axes.mc],
              ["DC", axes.desc],
              ["IC", axes.ic],
            ] as const
          ).map(([label, deg]) => {
            const p = point(deg, 105);
            return (
              <text
                key={label}
                x={p.x}
                y={p.y}
                fill="var(--foreground)"
                fontSize="10"
                textAnchor="middle"
              >
                {label}
              </text>
            );
          })}
        {showAspects &&
          aspects.map((a) => {
            const p = point(a.from, 29),
              q = point(a.to, 29);
            const focused =
              target?.kind === "aspect"
                ? target.label === a.a + " · " + a.name + " · " + a.b
                : !!selected && (a.a === selected || a.b === selected);
            return (
              <line
                key={a.a + a.b + a.name}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                stroke={a.color}
                className="sky-aspect-line"
                opacity={target ? (focused ? 1 : 0.12) : 0.45}
                strokeWidth={focused ? 2 : 0.8}
              />
            );
          })}
        {positions.map((p, i) => {
          const a = point(p.longitude, 110),
            b = point(p.longitude, radii[i]);
          return (
            <g
              key={p.name}
              role="button"
              tabIndex={0}
              aria-label={p.name + " · " + p.sign}
              aria-pressed={selected === p.name}
              className="sky-planet"
              onClick={() => toggle(p.name)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  toggle(p.name);
                }
              }}
            >
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="var(--jardim-brand-readable)"
                opacity={selected === p.name ? 0.85 : 0.24}
              />
              <circle cx={b.x} cy={b.y} r="15" fill="transparent" />
              <circle className="sky-planet-disc" cx={b.x} cy={b.y} r="12" />
              <text
                x={b.x}
                y={b.y + 5}
                fill="var(--foreground)"
                textAnchor="middle"
                fontSize="17"
              >
                {p.glyph + "\uFE0E"}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="grid grid-cols-3 gap-2 text-center">
        {positions
          .filter((p) => p.name === "Sol" || p.name === "Lua")
          .map((p) => (
            <button
              key={p.name}
              type="button"
              className="min-h-14"
              onClick={() => choose("planet", p.name)}
            >
              <span className="block text-2xl text-primary">{p.glyph}</span>
              <span className="text-xs">
                {p.name} · {p.sign}
              </span>
            </button>
          ))}
        <button
          type="button"
          disabled={!axes}
          className="min-h-14 disabled:opacity-50"
          onClick={() => choose("axis", "Ascendente")}
        >
          <span className="block text-2xl text-primary">↑</span>
          <span className="text-xs">
            {axes ? signs[Math.floor(axes.asc / 30)] : "Sem ascendente"}
          </span>
        </button>
      </div>
      <nav className="eclipse-atlas-nav" aria-label="Explorar mapa">
        {(
          [
            { id: "planets", label: "Planetas", Icon: Orbit },
            { id: "houses", label: "Casas", Icon: House },
            { id: "aspects", label: "Aspectos", Icon: Network },
            { id: "elements", label: "Elementos", Icon: Flame },
            { id: "signs", label: "Signos", Icon: Sparkles },
            { id: "axes", label: "Eixos", Icon: Compass },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() =>
              void navigate({
                resetScroll: false,
                search: (old) => ({ ...old, atlasSection: id }),
              })
            }
          >
            <Icon aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>
      <dialog
        ref={sheet}
        className="eclipse-sheet"
        aria-label="Interpretação astrológica"
        onCancel={(e) => {
          e.preventDefault();
          setTarget(undefined);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            const rect = e.currentTarget.getBoundingClientRect();
            if (
              e.clientX < rect.left ||
              e.clientX > rect.right ||
              e.clientY < rect.top ||
              e.clientY > rect.bottom
            )
              setTarget(undefined);
          }
        }}
      >
        {target && (
          <>
            <div className="flex justify-between items-center">
              <span className="text-xs text-muted-foreground">
                ATLAS CELESTIAL
              </span>
              <button
                type="button"
                className="min-h-11 px-3"
                onClick={() => setTarget(undefined)}
              >
                Fechar
              </button>
            </div>{" "}
            {active && (
              <section
                aria-live="polite"
                className="rounded-2xl border border-border bg-card p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="jardim-editorial text-lg">
                    {active.glyph} {active.name}
                  </h3>
                  <button
                    type="button"
                    className="min-h-11 px-3 text-sm"
                    onClick={() => {
                      setTarget(undefined);
                    }}
                  >
                    Limpar
                  </button>
                </div>
                <p className="text-sm">
                  {active.sign} · {active.degree.toFixed(2)}°{" "}
                  {active.retrograde ? "· Retrógrado" : ""}
                  {axes ? " · Casa " + axes.houseOf(active.longitude) : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {
                    aspects.filter(
                      (a) => a.a === active.name || a.b === active.name,
                    ).length
                  }{" "}
                  aspectos calculados
                </p>
              </section>
            )}
            {target && (
              <section className="space-y-2 rounded-2xl border border-border bg-card p-3">
                <div className="flex items-center justify-between">
                  <h3 className="jardim-editorial text-lg">
                    Constelações · {target.label}
                  </h3>
                  <button
                    type="button"
                    className="min-h-11 px-2"
                    onClick={() => {
                      setTarget(undefined);
                    }}
                  >
                    Fechar
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {relatedTargets(target, positions, aspects, axes).map(
                    (item) => atlasButton(item.kind, item.label),
                  )}
                </div>
              </section>
            )}
            {target && (
              <AtlasInterpretation
                key={JSON.stringify([
                  target,
                  instant,
                  latitude,
                  longitude,
                  system,
                ])}
                target={target}
                instant={instant}
                latitude={latitude}
                longitude={longitude}
                system={system}
                natal={natal}
              />
            )}
          </>
        )}
      </dialog>
      {tab === "signs" && (
        <div className="grid grid-cols-3 gap-2">
          {signs.map((sign) => atlasButton("sign", sign))}
        </div>
      )}
      {tab === "elements" && (
        <AstroAlchemy positions={positions} target={target} onChoose={choose} />
      )}
      {tab === "houses" &&
        (axes ? (
          <div className="grid grid-cols-3 gap-2">
            {axes.cusps.map((deg, i) =>
              atlasButton(
                "house",
                "Casa " + (i + 1),
                signs[Math.floor(deg / 30)],
              ),
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Abra um mapa natal com coordenadas para calcular casas.
          </p>
        ))}
      {tab === "axes" && latitude != null && longitude != null && (
        <div className="space-y-2">
          <label className="block text-sm">
            Sistema de casas
            <select
              className="ml-2 rounded border border-violet-400/30 bg-background text-base"
              value={system}
              onChange={(e) =>
                setSystem(e.target.value === "whole" ? "whole" : "equal")
              }
            >
              <option value="equal">Casas iguais</option>
              <option value="whole">Signos inteiros</option>
            </select>
          </label>
          {axes ? (
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["Ascendente", axes.asc],
                  ["Meio do Céu", axes.mc],
                  ["Descendente", axes.desc],
                  ["Fundo do Céu", axes.ic],
                ] as const
              ).map(([label, deg]) => (
                <button
                  type="button"
                  onClick={() => choose("axis", label)}
                  key={label}
                  className="min-h-11 rounded-lg border border-border p-2 text-left text-xs"
                >
                  {label}
                  <div>
                    {signs[Math.floor(deg / 30)]} · {(deg % 30).toFixed(1)}°
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs">
              Eixos indisponíveis para estas coordenadas.
            </p>
          )}
        </div>
      )}
      <p className="text-sm">
        ☽ Lua: {(illumination * 100).toFixed(0)}% iluminada ·{" "}
        {
          [
            "Nova",
            "Crescente",
            "Quarto crescente",
            "Gibosa crescente",
            "Cheia",
            "Gibosa minguante",
            "Quarto minguante",
            "Minguante",
          ][Math.round(phase / 45) % 8]
        }
      </p>
      {tab === "planets" && (
        <div className="grid grid-cols-2 gap-2">
          {positions.map((p) => (
            <button
              type="button"
              aria-pressed={selected === p.name}
              onClick={() => toggle(p.name)}
              key={p.name}
              className="min-h-11 rounded-xl border border-border p-3 text-left text-xs aria-pressed:border-primary aria-pressed:bg-muted"
            >
              <AstroIcon
                name={planetIcon(p.name)}
                fallback={p.glyph}
                size={36}
              />{" "}
              {p.name}
              <div>
                {p.sign} · {p.degree.toFixed(1)}° {p.retrograde ? "℞" : ""}
                {axes && " · Casa " + axes.houseOf(p.longitude)}
              </div>
            </button>
          ))}
        </div>
      )}
      <label className="flex gap-2 text-sm">
        <input
          type="checkbox"
          checked={showAspects}
          onChange={(e) => setShowAspects(e.target.checked)}
        />{" "}
        Mostrar aspectos
      </label>
      {tab === "aspects" && (
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">
            Aspectos {selected && "· " + selected}
          </h3>
          {aspects
            .filter((a) => !selected || a.a === selected || a.b === selected)
            .map((a) => (
              <button
                type="button"
                onClick={() =>
                  choose("aspect", a.a + " · " + a.name + " · " + a.b)
                }
                key={a.a + a.b + a.name}
                className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-border px-2 text-left text-xs"
              >
                <span className="text-foreground">
                  <AstroIcon
                    name={aspectIcon(a.name)}
                    fallback={a.glyph}
                    size={24}
                  />{" "}
                  {a.a} · {a.b}
                </span>
                <span>
                  {a.name} · {a.deviation.toFixed(1)}°
                </span>
              </button>
            ))}
        </div>
      )}
      <p className="text-xs">
        ℞ indica movimento retrógrado aparente, estimado por diferença de
        longitude em 24h. Orbes convencionais fixos.
      </p>
      <p className="text-xs">
        Astronomy Engine · zodíaco tropical ·{" "}
        {axes
          ? "eixos aproximados e casas " +
            (system === "equal" ? "iguais" : "por signos inteiros")
          : "sem casas ou ascendente"}
        . Interpretação astrológica simbólica.
      </p>
    </div>
  );
}
