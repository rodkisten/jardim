import { AstroIcon, planetIcon, aspectIcon } from './AstroIcon';
import { natalAxes, type HouseSystem } from '../utils/astro-houses';
import './sky-chart.css';
import { useMemo, useState } from 'react';
import { calculateSky, glyphs, signs } from '../utils/astro-engine';
export function SkyChart({
  instant,
  latitude,
  longitude,
}: {
  instant: string;
  latitude?: number | null;
  longitude?: number | null;
}) {
  const [system, setSystem] = useState<HouseSystem>('equal');
  const [selected, setSelected] = useState('');
  const [showAspects, setShowAspects] = useState(true);
  const result = useMemo(() => {
    try {
      return { sky: calculateSky(instant), error: '' };
    } catch (e) {
      return { sky: null, error: e instanceof Error ? e.message : 'Cálculo indisponível' };
    }
  }, [instant]);
  if (!result.sky) return <p role="alert">{result.error}</p>;
  const { positions, phase, illumination, aspects } = result.sky;
  const axes =
    latitude != null && longitude != null ? natalAxes(instant, latitude, longitude, system) : null;
  const point = (deg: number, r: number) => ({
    x: 150 + r * Math.cos(((180 - deg + (axes?.asc ?? 0)) * Math.PI) / 180),
    y: 150 + r * Math.sin(((180 - deg + (axes?.asc ?? 0)) * Math.PI) / 180),
  });
  const active = positions.find(p => p.name === selected);
  const toggle = (name: string) => setSelected(old => old === name ? '' : name);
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
        {glyphs.map((g, i) => {
          const a = point(i * 30, 112),
            b = point(i * 30, 140),
            c = point(i * 30 + 15, 126);
          return (
            <g key={g}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#8b5cf6" />
              <text x={c.x} y={c.y + 5} textAnchor="middle" fill="var(--jardim-brand-readable)" fontSize="16">
                {g}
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
              <g key={i}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--jardim-brand-readable)" />
                <text x={m.x} y={m.y + 3} fill="#c4a5f5" textAnchor="middle" fontSize="9">
                  {i + 1}
                </text>
              </g>
            );
          })}
        {axes &&
          (
            [
              ['AC', axes.asc],
              ['MC', axes.mc],
              ['DC', axes.desc],
              ['IC', axes.ic],
            ] as const
          ).map(([label, deg]) => {
            const p = point(deg, 105);
            return (
              <text key={label} x={p.x} y={p.y} fill="var(--foreground)" fontSize="10" textAnchor="middle">
                {label}
              </text>
            );
          })}
        {showAspects &&
          aspects
            .filter((a) => !selected || a.a === selected || a.b === selected)
            .map((a) => {
              const p = point(a.from, 35),
                q = point(a.to, 35);
              return (
                <line
                  key={a.a + a.b + a.name}
                  x1={p.x}
                  y1={p.y}
                  x2={q.x}
                  y2={q.y}
                  stroke={a.color}
                  opacity=".7"
                />
              );
            })}
        {positions.map((p, i) => {
          const a = point(p.longitude, 110),
            b = point(p.longitude, 38 + i * 7);
          return (
            <g key={p.name} role="button" tabIndex={0} aria-label={p.name + " · " + p.sign} aria-pressed={selected === p.name} className="sky-planet" onClick={() => toggle(p.name)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggle(p.name); } }}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#a78bfa" opacity=".5" />
              <circle cx={b.x} cy={b.y} r="15" fill="transparent" />
              <circle className="sky-planet-disc" cx={b.x} cy={b.y} r="10" />
              <text x={b.x} y={b.y + 5} fill="var(--foreground)" textAnchor="middle" fontSize="15">
                {p.glyph}
              </text>
            </g>
          );
        })}
      </svg>
      {active && <section aria-live="polite" className="rounded-2xl border border-border bg-card p-4"><div className="flex items-center justify-between gap-2"><h3 className="jardim-editorial text-lg">{active.glyph} {active.name}</h3><button type="button" className="min-h-11 px-3 text-sm" onClick={() => setSelected("")}>Limpar</button></div><p className="text-sm">{active.sign} · {active.degree.toFixed(2)}° {active.retrograde ? "· Retrógrado" : ""}{axes ? " · Casa " + axes.houseOf(active.longitude) : ""}</p><p className="text-xs text-muted-foreground">{aspects.filter(a => a.a === active.name || a.b === active.name).length} aspectos calculados</p></section>}
      {latitude != null && longitude != null && (
        <div className="space-y-2">
          <label className="block text-sm">
            Sistema de casas
            <select
              className="ml-2 rounded border border-violet-400/30 bg-background text-base"
              value={system}
              onChange={(e) => setSystem(e.target.value === 'whole' ? 'whole' : 'equal')}
            >
              <option value="equal">Casas iguais</option>
              <option value="whole">Signos inteiros</option>
            </select>
          </label>
          {axes ? (
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['Ascendente', axes.asc],
                  ['Meio do Céu', axes.mc],
                  ['Descendente', axes.desc],
                  ['Fundo do Céu', axes.ic],
                ] as const
              ).map(([label, deg]) => (
                <div key={label} className="rounded-lg border border-violet-400/30 p-2 text-xs">
                  {label}
                  <div>
                    {signs[Math.floor(deg / 30)]} · {(deg % 30).toFixed(1)}°
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs">Eixos indisponíveis para estas coordenadas.</p>
          )}
        </div>
      )}
      <p className="text-sm">
        ☽ Lua: {(illumination * 100).toFixed(0)}% iluminada ·{' '}
        {
          [
            'Nova',
            'Crescente',
            'Quarto crescente',
            'Gibosa crescente',
            'Cheia',
            'Gibosa minguante',
            'Quarto minguante',
            'Minguante',
          ][Math.round(phase / 45) % 8]
        }
      </p>
      <div className="grid grid-cols-2 gap-2">
        {positions.map((p) => (
          <button
            type="button"
            aria-pressed={selected === p.name}
            onClick={() => toggle(p.name)}
            key={p.name}
            className="min-h-11 rounded-xl border border-border p-3 text-left text-xs aria-pressed:border-primary aria-pressed:bg-muted"
          >
            <AstroIcon name={planetIcon(p.name)} fallback={p.glyph} size={36} /> {p.name}
            <div>
              {p.sign} · {p.degree.toFixed(1)}° {p.retrograde ? '℞' : ''}
              {axes && ' · Casa ' + axes.houseOf(p.longitude)}
            </div>
          </button>
        ))}
      </div>
      <label className="flex gap-2 text-sm">
        <input
          type="checkbox"
          checked={showAspects}
          onChange={(e) => setShowAspects(e.target.checked)}
        />{' '}
        Mostrar aspectos
      </label>
      {showAspects && (
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">Aspectos {selected && '· ' + selected}</h3>
          {aspects
            .filter((a) => !selected || a.a === selected || a.b === selected)
            .map((a) => (
              <div key={a.a + a.b + a.name} className="flex justify-between gap-2 text-xs">
                <span className="text-foreground">
                  <AstroIcon name={aspectIcon(a.name)} fallback={a.glyph} size={24} /> {a.a} · {a.b}
                </span>
                <span>
                  {a.name} · {a.deviation.toFixed(1)}°
                </span>
              </div>
            ))}
        </div>
      )}
      <p className="text-xs">
        ℞ indica movimento retrógrado aparente, estimado por diferença de longitude em 24h. Orbes
        convencionais fixos.
      </p>
      <p className="text-xs">
        Astronomy Engine · zodíaco tropical ·{' '}
        {axes
          ? 'eixos aproximados e casas ' + (system === 'equal' ? 'iguais' : 'por signos inteiros')
          : 'sem casas ou ascendente'}
        . Interpretação astrológica simbólica.
      </p>
    </div>
  );
}
