import { Button } from "../../components/ui/button";
import { parseGardenBlock } from "./schema";

type Props = { source: string; onChange: (source: string) => void };
const labels: Record<string, string> = {
  title: "Título",
  value: "Valor",
  max: "Máximo",
  min: "Mínimo",
  before: "Antes",
  after: "Depois",
  unit: "Unidade",
  content: "Conteúdo",
  label: "Rótulo",
  variant: "Variante",
  month: "Mês",
  date: "Data",
  data: "Dados",
  items: "Itens",
  events: "Eventos",
  initial: "Valor inicial",
  checked: "Marcado",
  description: "Descrição",
  name: "Nome",
  children: "Componentes",
  fields: "Campos",
  columns: "Colunas",
  rows: "Linhas",
  url: "Endereço",
};
const cls =
  "w-full min-w-0 rounded-md border border-border bg-background px-2 py-2 text-base";
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function Field({
  name,
  value,
  change,
  kind,
}: {
  name: string;
  value: unknown;
  change: (value: unknown) => void;
  kind: unknown;
}) {
  const label = labels[name] ?? name;
  if (typeof value === "boolean")
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={value}
          onChange={(e) => change(e.target.checked)}
        />
        {label}
      </label>
    );
  if (typeof value === "number")
    return (
      <label className="block space-y-1 text-xs">
        {label}
        <input
          className={cls}
          type="number"
          step="any"
          value={value}
          onChange={(e) => {
            if (Number.isFinite(e.target.valueAsNumber))
              change(e.target.valueAsNumber);
          }}
        />
      </label>
    );
  if (typeof value === "string")
    return (
      <label className="block space-y-1 text-xs">
        {label}
        {name === "variant" && kind === "chart" ? (
          <select
            className={cls}
            value={value}
            onChange={(e) => change(e.target.value)}
          >
            {["bar", "line", "pie"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ) : ["content", "description", "details"].includes(name) ? (
          <textarea
            className={cls}
            value={value}
            onChange={(e) => change(e.target.value)}
          />
        ) : (
          <input
            className={cls}
            type={
              name === "date" ? "date" : name === "month" ? "month" : "text"
            }
            value={value}
            onChange={(e) => change(e.target.value)}
          />
        )}
      </label>
    );
  if (Array.isArray(value))
    return (
      <fieldset className="space-y-2 rounded-md border border-border/60 p-2">
        <legend className="px-1 text-xs">{label}</legend>
        {value.map((item, i) => (
          <div key={i} className="space-y-2 border-b border-border/40 pb-2">
            <Field
              name={String(i + 1)}
              value={item}
              kind={kind}
              change={(next) =>
                change(value.map((v, j) => (j === i ? next : v)))
              }
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => change(value.filter((_, j) => j !== i))}
            >
              Remover
            </Button>
          </div>
        ))}
        {value.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const first: unknown = value[value.length - 1];
              change([
                ...value,
                object(first) && typeof first.id === "string"
                  ? { ...first, id: crypto.randomUUID() }
                  : first,
              ]);
            }}
          >
            Adicionar semelhante
          </Button>
        )}
        {name === "events" && value.length === 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              change([
                {
                  date: new Date().toISOString().slice(0, 10),
                  title: "Novo evento",
                },
              ])
            }
          >
            Adicionar evento
          </Button>
        )}
      </fieldset>
    );
  if (object(value))
    return (
      <div className="space-y-2">
        {Object.entries(value)
          .filter(([key]) => !["id", "version", "type"].includes(key))
          .map(([key, child]) => (
            <Field
              key={key}
              name={key}
              value={child}
              kind={value.type ?? kind}
              change={(next) => change({ ...value, [key]: next })}
            />
          ))}
      </div>
    );
  return null;
}
export function GardenProperties({ source, onChange }: Props) {
  let raw: unknown;
  try {
    raw = JSON.parse(source);
  } catch {
    return (
      <p className="text-xs text-muted-foreground">
        Corrija a sintaxe no modo JSON.
      </p>
    );
  }
  if (!object(raw)) return null;
  const parsed = parseGardenBlock(source);
  return (
    <div className="space-y-3">
      {!parsed.ok && (
        <p role="status" className="text-xs text-destructive">
          {parsed.message}
        </p>
      )}
      <Field
        name="Propriedades"
        value={raw}
        kind={raw.type}
        change={(next) => onChange(JSON.stringify(next, null, 2))}
      />
    </div>
  );
}
