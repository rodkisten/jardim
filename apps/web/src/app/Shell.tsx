import { LayoutEditToggle } from '../components/LayoutEditToggle';
import { useLayoutEditing } from '../hooks/useLayoutEditing';
import { useLayoutEffect, useState } from 'react';
import { useScrollActions } from '../hooks/useScrollActions';
import { areaForPath } from '../utils/area-theme';
import { RouteMotion } from '../react/RouteMotion';
import { useCloudAutoSync } from '../utils/cloud-sync-auto';
import { useModules, moduleForPath } from '../hooks/useModules';
import { SyncStatus } from '../components/SyncStatus';
import {
  Link,
  Outlet,
  useRouterState,
  useSearch,
} from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { AppHeader } from './AppHeader';
import { BottomNavigation } from './BottomNavigation';
import { ModuleExplorer } from './ModuleExplorer';
export function Shell() {
  useCloudAutoSync();
  const preferences = useModules();
  const editing = useLayoutEditing();
  const [layoutError, setLayoutError] = useState('');
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = moduleForPath(pathname);
  const area = areaForPath(pathname);
  useLayoutEffect(() => {
    document.documentElement.dataset.area = area;
    return () => { delete document.documentElement.dataset.area; };
  }, [area]);
  const actionsHidden = useScrollActions(pathname);
  const exploring = useSearch({
    from: '__root__',
    select: (search) => search.overlay === 'modules',
  });
  return (
    <div
      data-actions-hidden={actionsHidden && !editing && !exploring ? 'true' : undefined}
      className="jardim-shell mx-auto min-h-dvh max-w-3xl"
    >
      <AppHeader insights={preferences.modules.insights} />
      <main className="jardim-main px-4 pt-1 sm:px-8">
        <SyncStatus />
        {editing && (
          <div className="mb-3 flex justify-end">
            <LayoutEditToggle />
          </div>
        )}
        {layoutError && <p role="alert">{layoutError}</p>}
        {active && !preferences.modules[active.id] ? (
          <section className="space-y-3 rounded-2xl border border-border p-5">
            <h1 className="jardim-editorial text-2xl">Módulo desativado</h1>
            <p className="text-sm">Seus dados continuam guardados.</p>
            <Link to="/settings" className="text-primary">
              Abrir configurações
            </Link>
          </section>
        ) : (
          <RouteMotion pathname={pathname}>
            <Outlet />
          </RouteMotion>
        )}
      </main>
      <BottomNavigation pathname={pathname} editing={editing} onError={setLayoutError} />
      {!editing && pathname !== '/diary' && preferences.modules.diary && (
        <Link
          to="/diary"
          aria-label="Criar memória"
          className="jardim-create fixed grid size-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg"
        >
          <Plus className="size-5" />
        </Link>
      )}
      <ModuleExplorer exploring={exploring} />
    </div>
  );
}
