import { Link } from '@tanstack/react-router';
import { House, CalendarDays, BookOpen, Layers, LibraryBig, Cross } from 'lucide-react';
import type { CSSProperties } from 'react';
import { LayoutSortable, LayoutItem } from '../components/LayoutSortable';
import { useSurfaceLayout, reorderSurface } from '../hooks/useSurfaceLayout';
import { moduleForPath, useModules } from '../hooks/useModules';

// Native snapshots are opt-in for page links, never for search-only navigation.
function pageTransition(current: string, target: string) {
  return (
    current !== target &&
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
const items = [
  { to: '/', label: 'Hoje', icon: House },
  { to: '/timeline', label: 'Timeline', icon: CalendarDays },
  { to: '/diary', label: 'Diário', icon: BookOpen },
  { to: '/capsules', label: 'Cápsulas', icon: Layers },
  { to: '/faith', label: 'Fé', icon: Cross },
  { to: '/acervo', label: 'Acervo', icon: LibraryBig },
] as const;
export function BottomNavigation({ pathname, editing, onError }: { pathname: string; editing: boolean; onError: (message: string) => void }) {
  const preferences = useModules();
  const order = useSurfaceLayout('navigation');
  const visible = order
    .flatMap((id) => items.filter((item) => item.to === id))
    .filter((item) => {
      const module = moduleForPath(item.to);
      return !module || preferences.modules[module.id];
    });
  const activeIndex = visible.findIndex((item) =>
    item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(item.to + '/'),
  );
  return (
      <LayoutSortable
        order={visible.map((item) => item.to)}
        onChange={(next) => {
          try {
            reorderSurface('navigation', next);
            onError('');
          } catch {
            onError('Não foi possível salvar a navegação.');
          }
        }}
      >
        <nav
          aria-label="Navegação principal"
          style={
            {
              gridTemplateColumns: `repeat(${Math.max(1, visible.length)}, minmax(0, 1fr))`,
              '--nav-count': Math.max(1, visible.length),
              '--nav-index': Math.max(0, activeIndex),
            } as CSSProperties
          }
          data-sliding={!editing && activeIndex >= 0 ? 'true' : undefined}
          className="jardim-nav fixed grid border border-border bg-card/95 backdrop-blur-xl"
        >
          {visible.map(({ to, label, icon: Icon }) => (
            <LayoutItem
              key={to}
              id={to}
              label={label}
              enabled={editing}
              compact
              className="min-w-0"
            >
              <Link
                to={to}
                viewTransition={pageTransition(pathname, to)}
                activeOptions={{ exact: to === '/', includeSearch: false }}
                activeProps={{ className: 'jardim-nav-active' }}
                inactiveProps={{ className: 'text-muted-foreground' }}
                className="jardim-nav-link flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-[10px]"
              >
                <Icon className="size-5" />
                {label}
              </Link>
            </LayoutItem>
          ))}
        </nav>
      </LayoutSortable>
  );
}
