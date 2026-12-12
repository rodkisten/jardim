import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Input } from "@rodkisten/girassol/react";
import { fidesPending, fidesSources } from "./fides-bibliography";

export function FidesBibliography() {
  const [query, setQuery] = useState("");
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLocaleLowerCase("pt-BR");
  const filter = normalize(query.trim());
  const sources = fidesSources.filter((work) =>
    normalize(work.title + " " + work.author + " " + work.reading).includes(
      filter,
    ),
  );
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <header className="space-y-1">
        <h3 className="jardim-editorial text-xl">Bibliografia · Fides et Ratio</h3>
        <p className="text-sm text-muted-foreground">
          {fidesSources.length} fontes para leitura imediata, auditadas nas
          aulas 001 e 005. Os textos abrem na fonte original; não são edições
          importadas no Scriptorium.
        </p>
      </header>
      <Input
        type="search"
        aria-label="Buscar bibliografia"
        placeholder="Obra, autor ou aula"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="space-y-2">
        {sources.map((work) => (
          <a
            key={work.id}
            href={work.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-xl border border-border p-3"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{work.title}</span>
              <span className="block text-xs text-muted-foreground">
                {work.author} · {work.language === "pt" ? "Português" : "Inglês"}
              </span>
              <span className="block text-xs text-muted-foreground">
                {work.reading}
              </span>
            </span>
            <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
          </a>
        ))}
        {!sources.length && (
          <p className="text-sm text-muted-foreground">Nenhuma fonte encontrada.</p>
        )}
      </div>
      <details className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer font-medium">
          Edições acadêmicas a localizar · {fidesPending.length}
        </summary>
        <p className="mt-2 text-xs text-muted-foreground">
          Acesso integral livre não confirmado. Procure uma edição autorizada
          em biblioteca ou livraria.
        </p>
        <ul className="mt-3 space-y-3 text-sm">
          {fidesPending.map((work) => (
            <li key={work.title}>
              <span className="font-medium">{work.title}</span>
              <span className="block text-xs text-muted-foreground">
                {work.author} · Aula {work.lessons}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
