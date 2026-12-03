import { useState } from 'react';
import { Activity, ArrowUpRight, Check, ChevronDown, Copy, Search } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import type { ActivityRecord } from '../lib/types';
import { dateTime, labels } from '../lib/formatting';

export function ActivityEntry({ item }: { item: ActivityRecord }) {
  const [copied, setCopied] = useState(false);
  const payload = JSON.stringify(item, null, 2);
  return <article className="rounded-2xl border border-border/70 bg-card p-3 shadow-sm sm:p-4">
    <div className="flex items-start gap-3">
      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
        {item.source === 'youtube_history' ? <Activity className="size-5" /> : <Search className="size-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="truncate">{item.product}</span><span aria-hidden="true">·</span>
          <time className="shrink-0" dateTime={item.observedAt}>{dateTime(item.observedAt)}</time>
        </div>
        <p className="line-clamp-2 break-words text-sm font-medium leading-snug">{item.detail}</p>
        <details className="group mt-2">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-xs text-primary select-none">
            Detalhes <ChevronDown className="size-3 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-3 space-y-2 rounded-xl bg-muted/60 p-3 text-xs">
            <p><span className="text-muted-foreground">Origem: </span>{labels[item.source]}</p>
            <p><span className="text-muted-foreground">Dispositivo: </span>{item.device || 'Desconhecido'}</p>
            <p><span className="text-muted-foreground">Recebido: </span>{dateTime(item.receivedAt)}</p>
            <a className="inline-flex max-w-full items-center gap-1 break-all text-primary underline underline-offset-2"
              href={item.url} target="_blank" rel="noopener noreferrer">
              Abrir endereço <ArrowUpRight className="size-3 shrink-0" />
            </a>
            <pre className="max-h-40 overflow-auto rounded-lg bg-background p-2 text-[11px] whitespace-pre-wrap break-all">{payload}</pre>
            <Button size="xs" variant="outline" onClick={() => void navigator.clipboard.writeText(payload).then(() => setCopied(true))}>
              {copied ? <Check /> : <Copy />}{copied ? 'Copiado' : 'Copiar JSON'}
            </Button>
          </div>
        </details>
      </div>
    </div>
  </article>;
}
