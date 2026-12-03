import { Link } from '@tanstack/react-router';
import { Flower2, ChartNoAxesCombined, Inbox as InboxIcon, Activity, Settings } from 'lucide-react';
import { JardimCommand } from '../components/JardimCommand';

export function AppHeader({ insights }: { insights: boolean }) {
  return (
      <header className="jardim-header flex items-center gap-1 px-4 pb-1">
        <Link to="/" aria-label="Jardim, início" className="flex items-center gap-1.5">
          <Flower2 className="size-5 text-primary" />
          <span className="jardim-editorial text-2xl">jardim.</span>
        </Link>
        <JardimCommand />
        {insights && (
          <Link to="/insights" aria-label="Insights" className="p-2 text-muted-foreground">
            <ChartNoAxesCombined className="size-5" />
          </Link>
        )}
        <Link to="/activity" aria-label="Observatório de atividades" className="p-2 text-muted-foreground">
          <Activity className="size-5" />
        </Link>
        <Link to="/inbox" aria-label="Inbox" className="p-2 text-muted-foreground">
          <InboxIcon className="size-5" />
        </Link>
        <Link to="/settings" aria-label="Configurações" className="p-2 text-muted-foreground">
          <Settings className="size-5" />
        </Link>
      </header>
  );
}
