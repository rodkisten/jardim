import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { projectPriorities, projectStatuses, type GardenBlock } from "./schema";
import { filterProjects, type Project } from "./project-board";
import { renderMarkdown } from "../../utils/markdown-engine";

type Links = Extract<GardenBlock, { type: "links" }>["items"];

export function GardenLinks({ links }: { links: Links }) {
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((link, index) => (
        <Button
          key={index}
          asChild
          variant="outline"
          size="sm"
          className="garden-ui-touch h-auto min-w-0 max-w-full whitespace-normal text-left"
        >
          <a href={link.url} target="_blank" rel="noopener noreferrer">
            <span className="min-w-0 [overflow-wrap:anywhere]">{link.label}</span>
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          </a>
        </Button>
      ))}
    </div>
  );
}

export function ProjectBoard({ items }: { items: Project[] }) {
  const [query, setQuery] = useState("");
  const [priority, setPriority] = useState("");
  const [status, setStatus] = useState("");
  const filtered = filterProjects(items, query, priority, status);

  return (
    <div className="min-w-0 space-y-2">
      <details className="rounded-md border border-border/60 p-2">
        <summary className="cursor-pointer text-xs font-medium">
          Filtros de projetos
        </summary>
        <div className="garden-ui-project-grid mt-2">
          <label className="garden-ui-field garden-ui-project-search">
            <span className="text-xs font-medium">Pesquisar projetos</span>
            <Input
              className="garden-ui-project-input"
              type="search"
              value={query}
              placeholder="Projeto, pendência ou tecnologia"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="garden-ui-field">
            <span className="text-xs font-medium">Prioridade</span>
            <select
              className="px-3"
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            >
              <option value="">Todas</option>
              {projectPriorities.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="garden-ui-field">
            <span className="text-xs font-medium">Status</span>
            <select
              className="px-3"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">Todos</option>
              {projectStatuses.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
      </details>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="status" className="text-xs text-muted-foreground">
          {filtered.length} de {items.length} itens
        </span>
        {Boolean(query || priority || status) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setQuery("");
              setPriority("");
              setStatus("");
            }}
          >
            Limpar filtros
          </Button>
        )}
      </div>
      <div className="garden-ui-project-grid">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="min-w-0 space-y-1 rounded-lg border border-border/60 p-2.5"
          >
            <div className="flex flex-wrap items-center gap-1">
              <Badge
                variant="outline"
                className="garden-ui-badge"
                data-tone={
                  item.priority === "P0"
                    ? "error"
                    : item.priority === "P1"
                      ? "warning"
                      : "pending"
                }
              >
                {item.priority}
              </Badge>
              <Badge
                variant="outline"
                className="garden-ui-badge"
                data-tone={
                  item.status === "bloqueado"
                    ? "error"
                    : item.status === "concluído"
                      ? "success"
                      : item.status === "em andamento"
                        ? "info"
                        : item.status === "aguardando"
                          ? "warning"
                          : "pending"
                }
              >
                {item.status}
              </Badge>
            </div>
            <h3 className="break-words text-sm font-semibold leading-snug">
              {item.name}
            </h3>
            <p className="break-words text-xs leading-relaxed text-muted-foreground">
              {item.description}
            </p>
            {item.details && (
              <details className="rounded-md border border-border p-2">
                <summary className="cursor-pointer font-medium">
                  Evidências e próximos passos
                </summary>
                <div
                  className="garden-ui-copy break-words"
                  dangerouslySetInnerHTML={{
                    __html: renderMarkdown(
                      item.details
                        .replaceAll("<", "&lt;")
                        .replaceAll(">", "&gt;"),
                    ),
                  }}
                />
              </details>
            )}
            {item.links?.length ? <GardenLinks links={item.links} /> : null}
          </article>
        ))}
      </div>
      {!filtered.length && (
        <p className="rounded-lg border border-dashed border-border p-4 text-muted-foreground">
          Nenhum item corresponde aos filtros.
        </p>
      )}
    </div>
  );
}
