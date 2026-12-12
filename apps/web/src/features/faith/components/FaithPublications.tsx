import { useState } from "react";
import { useReadingProgress } from "../hooks/useReadingProgress";
import { useMemories } from "../../../hooks/useMemories";
import { GardenMarkdown } from "../../garden-ui/GardenMarkdown";

export function FaithPublications({
  tag,
  empty,
}: {
  tag: string;
  empty: string;
}) {
  const { memories } = useMemories();
  const [query, setQuery] = useState("");
  const { read, toggle } = useReadingProgress(tag);
  const catalog = memories.filter((memory) => memory.tags.includes(tag));
  const completed = catalog.filter((memory) =>
    read.includes(String(memory.id)),
  ).length;
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  const publications = catalog.filter((memory) =>
    `${memory.title} ${memory.body ?? ""}`
      .toLocaleLowerCase("pt-BR")
      .includes(normalized),
  );
  return (
    <section className="min-w-0 space-y-4">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">
          {completed} de {catalog.length} publicações concluídas
        </p>
        {catalog.length > 0 && (
          <progress
            aria-label="Progresso de leitura"
            value={completed}
            max={catalog.length}
            className="h-2 w-full accent-primary"
          />
        )}
        <input
          type="search"
          aria-label="Buscar publicações"
          placeholder="Buscar no acervo"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-base"
        />
      </header>
      {catalog.length > 0 && publications.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nenhuma publicação encontrada.
        </p>
      )}
      {catalog.length === 0 && (
        <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">
          {empty}
        </p>
      )}
      {publications.map((memory) => (
        <details
          key={memory.id}
          className="min-w-0 rounded-xl border border-border bg-card p-4"
        >
          <summary className="cursor-pointer font-semibold">
            {memory.title}
          </summary>
          <div className="prose mt-4 min-w-0 max-w-none dark:prose-invert">
            <GardenMarkdown
              source={memory.body ?? ""}
              scope={String(memory.id)}
            />
          </div>
          <button
            type="button"
            aria-pressed={read.includes(String(memory.id))}
            onClick={() => toggle(String(memory.id))}
            className="mt-4 rounded-lg border border-border px-3 py-2 text-sm font-medium"
          >
            {read.includes(String(memory.id))
              ? "Leitura concluída · desfazer"
              : "Marcar como concluída"}
          </button>
        </details>
      ))}
    </section>
  );
}
