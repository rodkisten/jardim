import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Input } from "@rodkisten/girassol/react";

type OutlineUnit = { id: number; reference: string; ordinal: number };

function headingDepth(reference: string) {
  const last =
    reference
      .replace(/^CAPÍTULO · /, "")
      .split(" / ")
      .at(-1) ?? "";
  if (
    /^(?:(?:PRIMEIRA|SEGUNDA|TERCEIRA|QUARTA) PARTE|PARTE\s+[IVX\d]+)\b/i.test(
      last,
    )
  )
    return 0;
  if (/^Livro\s+[IVXLCDM\d]+\b/i.test(last)) return 0;
  if (/^(?:Catequese|Lição Catequética|Discurso|Homilia)\s+/i.test(last))
    return 1;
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
  currentOrdinal,
}: {
  edition: string;
  onChoose: (ordinal: number) => void;
  expanded?: boolean;
  currentOrdinal?: number;
}) {
  const [filter, setFilter] = useState("");
  const nav = useRef<HTMLElement>(null);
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
  useEffect(() => {
    if (filter || currentOrdinal == null) return;
    const list = nav.current;
    const active = list?.querySelector<HTMLElement>(
      '[aria-current="location"]',
    );
    if (list && active)
      list.scrollTop +=
        active.getBoundingClientRect().top -
        list.getBoundingClientRect().top -
        list.clientHeight / 3;
  }, [query.data, filter, currentOrdinal]);
  if (query.isError)
    return (
      <button type="button" onClick={() => void query.refetch()}>
        Recarregar sumário
      </button>
    );
  const headings = units.filter(
    (unit) =>
      /^CAPÍTULO · /.test(unit.reference) ||
      (headingDepth(unit.reference) >= 0 && !/ · \d+$/.test(unit.reference)),
  );
  const canonical = units.filter((unit) => /^§\d+$/.test(unit.reference));
  if (query.isPending) return <p role="status">Carregando sumário…</p>;
  if (!headings.length && !canonical.length)
    return (
      <p className="text-sm text-muted-foreground">
        Sem sumário para esta edição.
      </p>
    );
  const current = headings
    .filter((unit) => unit.ordinal <= (currentOrdinal ?? -1))
    .at(-1)?.ordinal;
  const needle = filter.trim().toLocaleLowerCase("pt-BR");
  const visible = needle
    ? [...headings, ...canonical]
        .filter((unit) =>
          unit.reference.toLocaleLowerCase("pt-BR").includes(needle),
        )
        .slice(0, 100)
    : headings;
  const content = (
    <div className="scriptorium-outline space-y-2">
      <Input
        aria-label="Buscar referência na obra"
        placeholder="Buscar capítulo ou referência"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
      />
      <nav
        ref={nav}
        aria-label="Referências da obra"
        className="scriptorium-outline-list"
      >
        {visible.map((unit) => (
          <button
            type="button"
            key={unit.id}
            onClick={() => onChoose(unit.ordinal)}
            aria-current={unit.ordinal === current ? "location" : undefined}
            style={{
              paddingInlineStart: Math.max(0, headingDepth(unit.reference)) * 8,
            }}
            className="scriptorium-outline-item"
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
    </div>
  );
  return expanded ? (
    content
  ) : (
    <details className="rounded-xl border border-border p-3">
      <summary>Sumário da leitura</summary>
      {content}
    </details>
  );
}
