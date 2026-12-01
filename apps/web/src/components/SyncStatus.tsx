import { isPreview } from '../utils/preview';
import { Link } from '@tanstack/react-router';
import { Check, RefreshCw } from 'lucide-react';
import { Button, cn } from '@rodkisten/girassol/react';
import { useSync } from '../hooks/useSync';
export function SyncStatus() {
  const { status, pending, conflicts, busy, syncNow } = useSync();
  if (isPreview)
    return (
      <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
        <span className="size-2 rounded-full bg-primary" />
        Preview · memórias neste dispositivo
      </div>
    );
  const settled = status === 'Tudo sincronizado' && !busy && pending === 0 && conflicts === 0;
  if (settled)
    return (
      <div className="mb-1 flex justify-end">
        <button
          type="button"
          onClick={syncNow}
          aria-label="Tudo sincronizado. Sincronizar agora"
          className="flex min-h-7 items-center gap-1 rounded-md px-2 text-[10px] text-muted-foreground"
        >
          <Check className="size-3" aria-hidden="true" /> Sincronizado
        </button>
      </div>
    );
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span role="status">
        {status}
        {pending > 0 ? ' · ' + pending + ' pendente(s)' : ''}
      </span>
      {conflicts > 0 && (
        <Link className="text-primary underline" to="/conflicts">
          {conflicts} conflito(s)
        </Link>
      )}
      <Button
        className="ml-auto"
        variant="ghost"
        size="icon"
        disabled={busy}
        aria-label="Sincronizar agora"
        onClick={syncNow}
      >
        <RefreshCw className={cn('size-4', busy && 'motion-safe:animate-spin')} />
      </Button>
    </div>
  );
}
