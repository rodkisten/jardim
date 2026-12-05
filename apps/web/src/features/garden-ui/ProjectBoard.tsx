import { useState } from 'react';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { projectPriorities, projectStatuses, type GardenBlock } from './schema';
import { filterProjects, type Project } from './project-board';
import { renderMarkdown } from '../../utils/markdown-engine';

type Links = Extract<GardenBlock, { type: 'links' }>['items'];

export function GardenLinks({ links }: { links: Links }) {
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((link, index) => (
        <Button
          key={index}
          asChild
          variant="outline"
          size="sm"
          className="min-h-11 whitespace-normal"
        >
          <a href={link.url} target="_blank" rel="noopener noreferrer">
            {link.label} ↗
          </a>
        </Button>
      ))}
    </div>
  );
}

export function ProjectBoard({ items }: { items: Project[] }) {
  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState('');
  const [status, setStatus] = useState('');
  const filtered = filterProjects(items, query, priority, status);

  return (
    <div className="min-w-0 space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 sm:col-span-2">
          <span className="text-xs font-medium">Pesquisar projetos</span>
          <Input
            className="min-h-11"
            type="search"
            value={query}
            placeholder="Projeto, pendência ou tecnologia"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <label className="grid gap-1">
          <span className="text-xs font-medium">Prioridade</span>
          <select
            className="min-h-11 min-w-0 rounded-md border bg-background px-3"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
          >
            <option value="">Todas</option>
            {projectPriorities.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-xs font-medium">Status</span>
          <select
            className="min-h-11 min-w-0 rounded-md border bg-background px-3"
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
              setQuery('');
              setPriority('');
              setStatus('');
            }}
          >
            Limpar filtros
          </Button>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {filtered.map((item) => (
          <article key={item.id} className="min-w-0 space-y-2 rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center gap-1">
              <Badge variant={item.priority === 'P0' ? 'destructive' : 'outline'}>
                {item.priority}
              </Badge>
              <Badge
                variant={
                  item.status === 'bloqueado'
                    ? 'destructive'
                    : item.status === 'concluído'
                      ? 'default'
                      : 'secondary'
                }
              >
                {item.status}
              </Badge>
            </div>
            <h3 className="break-words font-semibold">{item.name}</h3>
            <p className="break-words text-sm text-muted-foreground">{item.description}</p>
            {item.details && (
              <details className="rounded-md border p-2">
                <summary className="cursor-pointer font-medium">
                  Evidências e próximos passos
                </summary>
                <div
                  className="prose prose-sm max-w-none break-words"
                  dangerouslySetInnerHTML={{ __html: renderMarkdown(item.details) }}
                />
              </details>
            )}
            {item.links?.length ? <GardenLinks links={item.links} /> : null}
          </article>
        ))}
      </div>
      {!filtered.length && (
        <p className="rounded-lg border border-dashed p-4 text-muted-foreground">
          Nenhum item corresponde aos filtros.
        </p>
      )}
    </div>
  );
}
