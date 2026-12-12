import { Link, useSearch } from '@tanstack/react-router';
import { ChevronRight, Flower2 } from 'lucide-react';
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
          <Link to="/" className="flex items-center gap-1.5 rounded-sm transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-ring">
            <Flower2 aria-hidden="true" className="size-3.5" />
            <span>Jardim</span>
          </Link>
        </li>
        {memory && (
          <li className="flex shrink-0 items-center gap-2">
            <ChevronRight aria-hidden="true" className="size-3 opacity-50" />
            <Link to="/timeline" search={context ?? {}} className="transition-colors hover:text-foreground">Timeline</Link>
          </li>
        )}
        <li className="flex min-w-0 items-center gap-2">
          <ChevronRight aria-hidden="true" className="size-3 shrink-0 opacity-50" />
          <span aria-current="page" className="truncate font-medium text-foreground">{label}</span>
        </li>
      </ol>
    </nav>
  );
}
