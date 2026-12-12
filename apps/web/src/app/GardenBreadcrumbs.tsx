import { Link, useSearch } from '@tanstack/react-router';
import { ChevronDown, ChevronRight, Ellipsis, Flower2 } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { moduleForPath, useModules } from '../hooks/useModules';
import { useMemories } from '../hooks/useMemories';

const labels = {
  '/timeline': 'Timeline',
  '/diary': 'Diário',
  '/capsules': 'Cápsulas',
  '/search': 'Busca',
  '/conflicts': 'Conflitos',
  '/faith': 'Fé',
  '/acervo': 'Acervo',
  '/astro': 'Astrologia',
  '/herbarium': 'Herbário',
  '/mood': 'Humor',
  '/insights': 'Insights',
  '/settings': 'Configurações',
  '/integrations': 'Integrações',
  '/inbox': 'Inbox',
  '/activity': 'Atividades',
  '/vault': 'Cofre',
  '/lab': 'Laboratório',
} as const;

function MemoryBreadcrumbs({ pathname }: { pathname: string }) {
  const { memories } = useMemories();
  const { context } = useSearch({ from: '/memories/$id' });
  const memory = memories.find((item) => '/memories/' + encodeURIComponent(item.id) === pathname);
  return <BreadcrumbTrail label={memory?.title?.trim() || 'Memória'} memory context={context} />;
}

export function GardenBreadcrumbs({ pathname }: { pathname: string }) {
  if (pathname.startsWith('/memories/')) return <MemoryBreadcrumbs pathname={pathname} />;
  return <BreadcrumbTrail label={labels[pathname as keyof typeof labels]} />;
}

function BreadcrumbModuleMenu() {
  const preferences = useModules();
  const visible = (Object.keys(labels) as (keyof typeof labels)[]).filter((to) => {
    const module = moduleForPath(to);
    return !module || preferences.modules[module.id];
  });
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Navegar entre módulos"
          className="grid size-7 shrink-0 place-items-center rounded-md transition-colors duration-150 hover:bg-muted focus-visible:outline focus-visible:outline-ring"
        >
          <ChevronDown className="size-3.5" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 max-h-[60dvh] min-w-44 overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 duration-150 motion-reduce:animate-none"
        >
          {visible.map((to) => (
            <DropdownMenu.Item key={to} asChild>
              <Link to={to} className="block rounded-md px-3 py-2 text-sm outline-none transition-colors focus:bg-muted">
                {labels[to]}
              </Link>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function BreadcrumbTrail({ label, memory = false, context }: {
  label?: string;
  memory?: boolean;
  context?: import('../utils/timeline-context').TimelineSearch;
}) {
  if (!label) return null;

  return (
    <nav aria-label="Localização no Jardim" className="min-w-0 px-4 py-2 sm:px-8">
      <ol className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
        <li className="shrink-0">
          <Link to="/" className="flex items-center gap-1.5 rounded-sm transition-colors duration-150 hover:text-foreground focus-visible:outline focus-visible:outline-ring">
            <Flower2 aria-hidden="true" className="size-3.5" />
            <span className="hidden sm:inline">Jardim</span>
          </Link>
        </li>
        {memory && (
          <li className="flex shrink-0 items-center gap-2">
            <ChevronRight aria-hidden="true" className="size-3 opacity-50" />
            <Link
              to="/timeline"
              search={context ?? {}}
              className="hidden transition-colors hover:text-foreground sm:inline"
            >
              Timeline
            </Link>
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  aria-label="Mostrar caminho completo"
                  className="grid size-7 place-items-center rounded-md hover:bg-muted sm:hidden"
                >
                  <Ellipsis className="size-4" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="start"
                  sideOffset={6}
                  className="z-50 min-w-36 rounded-lg border border-border bg-card p-1 shadow-lg"
                >
                  <DropdownMenu.Item asChild>
                    <Link to="/timeline" search={context ?? {}} className="block rounded px-3 py-2 outline-none focus:bg-muted">
                      Timeline
                    </Link>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          </li>
        )}
        <li className="flex min-w-0 items-center gap-2">
          <ChevronRight aria-hidden="true" className="size-3 shrink-0 opacity-50" />
          <span aria-current="page" title={label} className="truncate font-medium text-foreground">{label}</span>
          {!memory && <BreadcrumbModuleMenu />}
        </li>
      </ol>
    </nav>
  );
}
