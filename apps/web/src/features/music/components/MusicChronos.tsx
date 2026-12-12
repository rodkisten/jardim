import { useInsightSettings } from "../../../hooks/useInsightSettings";
import { useMemo, useState } from "react";
import { Input } from "@rodkisten/girassol/react";
import { chronos, timeFormatter } from "../../../utils/music-chronos";
import type { LocalListening } from "../../../utils/music-insights-local";
const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export function MusicChronos({ rows }: { rows: readonly LocalListening[] }) {
  const settings = useInsightSettings();
  const [override, setZone] = useState<string | null>(null);
  const zone = override ?? settings.chronosZone;
  const [year, setYear] = useState(new Date().getFullYear());
  const valid = !zone || !!timeFormatter(zone);
  const data = useMemo(
    () => chronos(rows, valid ? zone : "", year),
    [rows, zone, valid, year],
  );
  const max = Math.max(1, ...data.hours),
    peak = data.hours.indexOf(Math.max(...data.hours));
  const dates = useMemo(() => {
    const result: string[] = [];
    for (
      let date = new Date(Date.UTC(year, 0, 1));
      date.getUTCFullYear() === year;
      date.setUTCDate(date.getUTCDate() + 1)
    )
      result.push(date.toISOString().slice(0, 10));
    return result;
  }, [year]);
  const dailyMax = Math.max(1, ...data.days.values());
  return (
    <section className="space-y-3 border-t border-border pt-4">
      <h3 className="jardim-editorial text-xl">Chronos · Ritmos de escuta</h3>
      <label className="block text-sm">
        Fuso assumido para histórico sem horário local
        <Input
          placeholder="Ex.: America/Sao_Paulo"
          value={zone}
          onChange={(e) => setZone(e.target.value.trim())}
        />
      </label>
      {!valid && (
        <p role="alert" className="text-xs">
          Fuso inválido. Use um identificador IANA.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Opcional: aplicar um único fuso ao histórico desconhecido é uma
        hipótese, não uma reconstrução de viagens. Registros com horário local
        preservam sua origem.
      </p>
      <label className="block text-sm">
        Ano
        <select
          className="block w-full rounded-lg border border-border bg-background p-2 text-base"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
        >
          {Array.from(
            { length: Math.max(1, new Date().getFullYear() - 1999) },
            (_, i) => new Date().getFullYear() - i,
          ).map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </label>
      <p className="text-xs text-muted-foreground">
        {data.known} escutas no ano · {data.assumed} com fuso assumido ·{" "}
        {data.unknown} sem horário local no acervo completo.
      </p>
      <svg
        viewBox="0 0 240 240"
        className="mx-auto w-full max-w-xs"
        role="img"
        aria-label="Distribuição de escutas por hora"
      >
        <circle
          cx="120"
          cy="120"
          r="40"
          fill="none"
          stroke="currentColor"
          opacity=".2"
        />
        {data.hours.map((count, i) => {
          const a = (i * Math.PI) / 12 - Math.PI / 2;
          return (
            <line
              key={i}
              x1={120 + 48 * Math.cos(a)}
              y1={120 + 48 * Math.sin(a)}
              x2={120 + (48 + (48 * count) / max) * Math.cos(a)}
              y2={120 + (48 + (48 * count) / max) * Math.sin(a)}
              stroke="currentColor"
              className="text-primary"
              strokeWidth="7"
              strokeLinecap="round"
            >
              <title>
                {i}h: {count}
              </title>
            </line>
          );
        })}
        <text
          x="120"
          y="120"
          textAnchor="middle"
          fill="currentColor"
          fontSize="22"
        >
          {data.known ? peak + "h" : "—"}
        </text>
        <text
          x="120"
          y="136"
          textAnchor="middle"
          fill="currentColor"
          fontSize="9"
        >
          Pico de escutas
        </text>
        {[0, 6, 12, 18].map((i) => {
          const a = (i * Math.PI) / 12 - Math.PI / 2;
          return (
            <text
              key={i}
              x={120 + 110 * Math.cos(a)}
              y={124 + 110 * Math.sin(a)}
              textAnchor="middle"
              fontSize="10"
              fill="currentColor"
            >
              {i}h
            </text>
          );
        })}
      </svg>
      <div className="grid grid-cols-7 gap-1">
        {data.weekdays.map((count, i) => (
          <div key={i} className="text-center text-xs">
            <p>{weekdays[i]}</p>
            <strong>{count}</strong>
          </div>
        ))}
      </div>
      <h4 className="text-sm font-medium">Calendário anual</h4>
      <div className="grid grid-cols-12 gap-1">
        {dates.map((date) => (
          <div
            key={date}
            title={date + ": " + (data.days.get(date) ?? 0)}
            aria-label={date + ": " + (data.days.get(date) ?? 0)}
            className="aspect-square rounded-sm bg-primary"
            style={{
              opacity: data.days.has(date)
                ? 0.2 + (0.8 * (data.days.get(date) ?? 0)) / dailyMax
                : 0.07,
            }}
          />
        ))}
      </div>
      <details className="text-xs text-muted-foreground">
        <summary>Contagens por hora</summary>
        {data.hours.map((count, i) => (
          <p key={i}>
            {i}h: {count}
          </p>
        ))}
      </details>
    </section>
  );
}
