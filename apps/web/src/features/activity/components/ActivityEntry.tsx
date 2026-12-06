import { useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Copy } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import type { ActivityRecord } from '../lib/types';
import { dateTime, labels } from '../lib/formatting';
import { describeActivity, kindLabels } from '../lib/presentation';
import { ActivityContent } from './ActivityContent';
import { TmdbCard } from './TmdbCard';
import { MediaMetadata } from './MediaMetadata';

export function ActivityEntry({ item }: { item: ActivityRecord }) {
  const [copied, setCopied] = useState(false);
  const payload = JSON.stringify(item, null, 2);
  const presentation = describeActivity(item);
  const { href } = presentation;

  return (
    <article className="space-y-3 rounded-2xl border border-border/70 bg-card p-3 sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="min-w-0 break-words">
          <span className="font-medium text-foreground">{item.product}</span>
          <span aria-hidden="true"> · </span>
          {kindLabels[presentation.kind]}
        </span>
        <time dateTime={item.observedAt}>{dateTime(item.observedAt)}</time>
      </header>

      <ActivityContent key={item.url} item={item} presentation={presentation} />
      <MediaMetadata item={item} />
      {item.source === 'imdb' && <TmdbCard key={item.url} url={item.url} />}

      <details className="group border-t border-border/60 pt-2">
        <summary className="flex cursor-pointer list-none items-center gap-1 text-xs text-muted-foreground select-none focus-visible:text-primary">
          Detalhes da captura{' '}
          <ChevronDown className="size-3 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3 space-y-2 rounded-xl bg-muted/60 p-3 text-xs">
          <p className="break-words">{item.detail}</p>
          <p>
            <span className="text-muted-foreground">Origem: </span>
            {labels[item.source]}
          </p>
          <p>
            <span className="text-muted-foreground">Dispositivo: </span>
            {item.device || 'Desconhecido'}
          </p>
          <p>
            <span className="text-muted-foreground">Recebido: </span>
            {dateTime(item.receivedAt)}
          </p>
          {href && (
            <a
              className="inline-flex max-w-full items-center gap-1 break-all text-primary underline underline-offset-2"
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir endereço <ArrowUpRight className="size-3 shrink-0" />
            </a>
          )}
          <pre className="max-h-40 overflow-auto rounded-lg bg-background p-2 text-[11px] whitespace-pre-wrap break-all">
            {payload}
          </pre>
          <Button
            size="xs"
            variant="outline"
            onClick={() => void navigator.clipboard.writeText(payload).then(() => setCopied(true))}
          >
            {copied ? <Check /> : <Copy />}
            {copied ? 'Copiado' : 'Copiar JSON'}
          </Button>
        </div>
      </details>
    </article>
  );
}
