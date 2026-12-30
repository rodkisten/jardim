import { Input } from "@rodkisten/girassol/react";
import { precisionSchema, type LifeTemporal } from "./temporal";

export function ContextDate({ value, onChange }: {
  value: LifeTemporal; onChange: (value: LifeTemporal) => void;
}) {
  const inputType = value.precision === "month" ? "month" :
    value.precision === "year" ? "text" : "date";
  return (
    <fieldset className="min-w-0 space-y-3 rounded-xl border border-border/70 p-3">
      <legend className="px-1 text-sm font-medium">Quando aconteceu?</legend>
      <select aria-label="Precisão do período" className="min-h-12 w-full rounded-lg border border-border bg-background px-3 text-base"
        value={value.precision} onChange={(event) => onChange({
          precision: precisionSchema.parse(event.target.value), value: "", end: "", approximate: false,
        })}>
        <option value="unknown">Não lembro a data</option>
        <option value="day">Dia exato</option>
        <option value="month">Mês e ano</option>
        <option value="year">Só o ano</option>
        <option value="range">Intervalo de datas</option>
      </select>
      {value.precision !== "unknown" && <>
        <label className="block min-w-0 space-y-1 text-sm">
          <span>{value.precision === "range" ? "Início" : "Data"}</span>
          <Input type={inputType} inputMode={value.precision === "year" ? "numeric" : undefined}
            placeholder={value.precision === "year" ? "AAAA" : undefined} maxLength={value.precision === "year" ? 4 : undefined}
            className="min-h-12 min-w-0 w-full text-base" value={value.value}
            onChange={(event) => onChange({ ...value, value: event.target.value })} />
        </label>
        {value.precision === "range" && <label className="block space-y-1 text-sm">
          <span>Fim</span>
          <Input type="date" className="min-h-12 min-w-0 w-full text-base" value={value.end}
            onChange={(event) => onChange({ ...value, end: event.target.value })} />
        </label>}
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" className="size-5 accent-primary" checked={value.approximate}
            onChange={(event) => onChange({ ...value, approximate: event.target.checked })} />
          Data aproximada
        </label>
      </>}
    </fieldset>
  );
}
