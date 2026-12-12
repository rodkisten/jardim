import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { useNavigate, useSearch } from "@tanstack/react-router";

export function HarmoniaFilters() {
  const search = useSearch({ from: "/insights" });
  const navigate = useNavigate({ from: "/insights" });
  const update = (patch: Partial<typeof search>) =>
    void navigate({
      search: (old) => ({
        ...old,
        ...patch,
        tab: "music" as const,
        hlimit: undefined,
      }),
      replace: true,
    });
  return (
    <div className="space-y-2">
      <Input
        aria-label="Buscar faixa, artista ou álbum"
        placeholder="Buscar faixa, artista ou álbum"
        value={search.hq ?? ""}
        onChange={(event) => update({ hq: event.target.value || undefined })}
      />
      <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0 text-xs text-muted-foreground">
          BPM mínimo
          <Input
            type="number"
            min={1}
            max={500}
            value={search.hmin ?? ""}
            onChange={(event) =>
              update({ hmin: event.target.valueAsNumber || undefined })
            }
          />
        </label>
        <label className="min-w-0 text-xs text-muted-foreground">
          BPM máximo
          <Input
            type="number"
            min={1}
            max={500}
            value={search.hmax ?? ""}
            onChange={(event) =>
              update({ hmax: event.target.valueAsNumber || undefined })
            }
          />
        </label>
        <label className="min-w-0 text-xs text-muted-foreground">
          Energia mínima (0–1)
          <Input
            type="number"
            min={0}
            max={1}
            step={0.1}
            value={search.henergy ?? ""}
            onChange={(event) =>
              update({
                henergy: Number.isFinite(event.target.valueAsNumber)
                  ? event.target.valueAsNumber
                  : undefined,
              })
            }
          />
        </label>
        <label className="min-w-0 text-xs text-muted-foreground">
          Cobertura
          <select
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
            value={search.hcoverage ?? ""}
            onChange={(event) =>
              update({
                hcoverage:
                  event.target.value === "known" ||
                  event.target.value === "missing"
                    ? event.target.value
                    : undefined,
              })
            }
          >
            <option value="">Todas</option>
            <option value="known">Com atributos</option>
            <option value="missing">Sem atributos</option>
          </select>
        </label>
      </div>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={() =>
          update({
            hq: undefined,
            hmin: undefined,
            hmax: undefined,
            henergy: undefined,
            hcoverage: undefined,
          })
        }
      >
        Limpar filtros
      </Button>
    </div>
  );
}
