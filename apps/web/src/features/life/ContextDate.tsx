import { Input } from "@rodkisten/girassol/react";
import { precisionSchema, type LifeTemporal } from "./temporal";

export function ContextDate({
  value,
  onChange,
}: {
  value: LifeTemporal;
  onChange: (value: LifeTemporal) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend>Período</legend>
      <select
        aria-label="Precisão do período"
        className="w-full rounded-md border bg-background p-3 text-base"
        value={value.precision}
        onChange={(event) =>
          onChange({
            ...value,
            precision: precisionSchema.parse(event.target.value),
            value: "",
            end: "",
          })
        }
      >
        <option value="unknown">Sem data</option>
        <option value="day">Dia</option>
        <option value="month">Mês</option>
        <option value="year">Ano</option>
        <option value="range">Intervalo</option>
      </select>
      {value.precision !== "unknown" && (
        <Input
          aria-label="Início"
          placeholder="AAAA, AAAA-MM ou AAAA-MM-DD"
          value={value.value}
          onChange={(event) =>
            onChange({ ...value, value: event.target.value })
          }
        />
      )}
      {value.precision === "range" && (
        <Input
          aria-label="Fim"
          placeholder="AAAA-MM-DD"
          value={value.end}
          onChange={(event) => onChange({ ...value, end: event.target.value })}
        />
      )}
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={value.approximate}
          onChange={(event) =>
            onChange({ ...value, approximate: event.target.checked })
          }
        />
        Aproximada
      </label>
    </fieldset>
  );
}
