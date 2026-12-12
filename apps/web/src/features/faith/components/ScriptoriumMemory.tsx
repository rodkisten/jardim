import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@rodkisten/girassol/react";

type Entry = {
  id: string;
  kind: string;
  reference: string;
  body: string;
  note: string | null;
  start_offset: number | null;
  end_offset: number | null;
};
const filters = [
  ["all", "Tudo"],
  ["bookmark", "Favoritos"],
  ["highlight", "Destaques"],
  ["note", "Notas"],
] as const;
export function ScriptoriumMemory() {
  const [filter, setFilter] = useState<string>("all");
  const query = useQuery({
    queryKey: ["scriptorium", "annotations", "memory"],
    queryFn: async ({ signal }): Promise<Entry[]> => {
      const response = await fetch("/faith/scriptorium/annotations", {
        signal,
      });
      if (!response.ok) throw Error("Acervo indisponível");
      return (await response.json()).items;
    },
  });
  const entries = (query.data ?? []).filter(
    (item) => filter === "all" || item.kind === filter,
  );
  return (
    <section className="space-y-4">
      <h2 className="jardim-editorial text-2xl">Memoria</h2>
      <div className="flex flex-wrap gap-2">
        {filters.map(([id, label]) => (
          <Button
            key={id}
            variant={filter === id ? "default" : "outline"}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </Button>
        ))}
      </div>
      {query.isPending && <p role="status">Carregando anotações…</p>}
      {query.isError && (
        <Button onClick={() => void query.refetch()}>Tentar novamente</Button>
      )}
      {query.isSuccess && !entries.length && (
        <p className="text-muted-foreground">Nenhuma anotação nesta coleção.</p>
      )}
      {entries.map((item) => (
        <article
          key={item.id}
          className="space-y-2 rounded-2xl border border-border bg-card p-4"
        >
          <h3 className="font-semibold">{item.reference}</h3>
          <p className="whitespace-pre-wrap break-words font-serif leading-relaxed">
            {item.body.slice(
              item.start_offset ?? 0,
              item.end_offset ?? item.body.length,
            )}
          </p>
          {item.note && (
            <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
              {item.note}
            </p>
          )}
        </article>
      ))}
    </section>
  );
}
