import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Input } from "@rodkisten/girassol/react";

type OutlineUnit = { id: number; reference: string; ordinal: number };

function headingDepth(reference: string) {
  const last = reference.split(" / ").at(-1) ?? "";
  if (
    /^(?:(?:PRIMEIRA|SEGUNDA|TERCEIRA|QUARTA) PARTE|PARTE\s+[IVX\d]+)\b/i.test(
      last,
    )
  )
    return 0;
  if (/SEC[ÇC][ÃA]O/i.test(last)) return 1;
  if (/^CAP[ÍI]TULO\b/i.test(last)) return 2;
  if (/^ARTIGO\s+\d+/i.test(last)) return 3;
  return -1;
}

/** Navigate loaded units without replacing the annotated reader. */
export function ScriptoriumOutline({
  edition,
  onChoose,
  expanded = false,
}: {
  edition: string;
  onChoose: (ordinal: number) => void;
  expanded?: boolean;
}) {
  const [filter, setFilter] = useState("");
  const query = useQuery({
    queryKey: ["scriptorium", "outline", edition],
    queryFn: async ({ signal }): Promise<OutlineUnit[]> => {
      const response = await fetch(
        "/faith/scriptorium/outline?" + new URLSearchParams({ edition }),
        { signal, credentials: "same-origin" },
      );
      if (!response.ok) throw new Error("Sumário indisponível");
      return (await response.json()).items;
    },
  });
  const units = query.data ?? [];
  if (query.isError)
    return (
      <button type="button" onClick={() => void query.refetch()}>
        Recarregar sumário
      </button>
    );
  const headings = units.filter((unit) => headingDepth(unit.reference) >= 0);
  const canonical = units.filter((unit) => /^§\d+$/.test(unit.reference));
  if (!headings.length && !canonical.length) return null;
  const needle = filter.trim().toLocaleLowerCase("pt-BR");
  const visible = needle
    ? [...headings, ...canonical]
        .filter((unit) =>
          unit.reference.toLocaleLowerCase("pt-BR").includes(needle),
        )
        .slice(0, 100)
    : headings;
  return (
    <details
      open={expanded || undefined}
      className="rounded-xl border border-border p-3"
    >
      <summary className="cursor-pointer text-sm font-medium">
        Sumário da leitura
      </summary>
      <div className="mt-3 space-y-2">
        <Input
          aria-label="Buscar referência na obra"
          placeholder="Buscar capítulo ou §2052"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
        <nav
          aria-label="Referências da obra"
          className="max-h-72 space-y-1 overflow-y-auto"
        >
          {visible.map((unit) => (
            <button
              type="button"
              key={unit.id}
              onClick={() => onChoose(unit.ordinal)}
              style={{
                paddingInlineStart:
                  Math.max(0, headingDepth(unit.reference)) * 12,
              }}
              className="block w-full rounded px-2 py-2 text-left text-sm hover:bg-muted"
            >
              {unit.reference
                .replace(/^CAPÍTULO · /, "")
                .split(" / ")
                .at(-1)}
            </button>
          ))}
          {!visible.length && (
            <p className="text-xs text-muted-foreground">
              Nenhuma referência encontrada na obra.
            </p>
          )}
        </nav>
        <p className="text-xs text-muted-foreground">
          Selecione uma referência para abrir a leitura naquele ponto.
        </p>
      </div>
    </details>
  );
}
