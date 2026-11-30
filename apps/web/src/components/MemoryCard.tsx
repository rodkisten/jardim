import { useState } from 'react';
import { LinkPreviews } from './LinkPreviews';
import { extractLinks } from '../utils/link-preview';
import { Link } from '@tanstack/react-router';
import { Attachment } from './Attachment';
import { attachmentIds } from '../utils/attachments';
import {
  BookOpen,
  Music2,
  Video,
  CloudSun,
  Image,
  ArrowUpRight,
  Paperclip,
  Link2,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
} from 'lucide-react';
import { Badge, Card, CardContent } from '@rodkisten/girassol/react';
import type { Memory } from '@rodkisten/jardim-contracts';
import { memorySource, sources } from '../utils/timeline';

const icons = {
  diary: BookOpen,
  youtube: Video,
  spotify: Music2,
  culture: Image,
  weather: CloudSun,
};
export function MemoryCard({ memory, compact = false }: { memory: Memory; compact?: boolean }) {
  const [index, setIndex] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const source = memorySource(memory);
  const Icon = icons[source];
  const body = memory.body.replace(/\[anexo:[^\]]+\]/g, '').trim();
  const attachments = [...new Set(attachmentIds(memory.body))];
  const links = extractLinks(body);
  const activeAttachment = Math.min(index, Math.max(0, attachments.length - 1));
  const excerpt = body.replace(/https?:\/\/[^\s<>]+/g, '').trim();
  return (
    <Card className="min-w-0 gap-2 py-3">
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10">
            <Icon className="size-4 text-primary" />
          </span>
          <span className="font-medium">{sources[source]}</span>
          <time className="ml-auto" dateTime={new Date(memory.createdAt).toISOString()}>
            {new Date(memory.createdAt).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </time>
          <details className="relative">
            <summary
              aria-label="Ações da memória"
              className="cursor-pointer list-none rounded-md p-2 hover:bg-muted"
            >
              <MoreHorizontal className="size-4" />
            </summary>
            <div className="absolute right-0 z-20 mt-1 w-40 space-y-1 rounded-xl border border-border bg-card p-2 shadow-lg">
              <Link
                to="/memories/$id"
                params={{ id: memory.id }}
                className="block rounded-md p-2 hover:bg-muted"
              >
                Abrir memória
              </Link>
              {!compact && links.length > 0 && (
                <button
                  type="button"
                  className="w-full rounded-md p-2 text-left hover:bg-muted"
                  onClick={() => setShowPreview((old) => !old)}
                >
                  {showPreview ? 'Ocultar preview' : 'Mostrar preview'}
                </button>
              )}
            </div>
          </details>
        </div>
        <h3 className="jardim-editorial break-words text-xl">
          <Link
            className="flex items-start justify-between gap-2"
            to="/memories/$id"
            params={{ id: memory.id }}
          >
            <span>{memory.title}</span>
            <ArrowUpRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
          </Link>
        </h3>
        {!compact && excerpt && (
          <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
            {excerpt}
          </p>
        )}
        {!compact && attachments.length > 0 && (
          <div className="space-y-2">
            <Attachment key={attachments[activeAttachment]} id={attachments[activeAttachment]} />
            {attachments.length > 1 && (
              <div className="flex items-center justify-between rounded-lg bg-muted p-1">
                <button
                  type="button"
                  aria-label="Anexo anterior"
                  disabled={activeAttachment === 0}
                  onClick={() => setIndex(activeAttachment - 1)}
                  className="rounded-md p-2 disabled:opacity-30"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {activeAttachment + 1} / {attachments.length}
                </span>
                <button
                  type="button"
                  aria-label="Próximo anexo"
                  disabled={activeAttachment === attachments.length - 1}
                  onClick={() => setIndex(activeAttachment + 1)}
                  className="rounded-md p-2 disabled:opacity-30"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            )}
          </div>
        )}
        {!compact && showPreview && links.length > 0 && (
          <LinkPreviews
            text={links[0]}
            fallback={
              <p className="text-xs text-muted-foreground">
                Preview indisponível ou desativado nas preferências.
              </p>
            }
          />
        )}
        {(attachments.length > 0 || links.length > 0) && (
          <Link
            to="/memories/$id"
            params={{ id: memory.id }}
            className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground"
          >
            {attachments.length > 0 && (
              <span className="flex items-center gap-1">
                <Paperclip className="size-3" />
                {attachments.length} {attachments.length === 1 ? 'anexo' : 'anexos'}
              </span>
            )}
            {links.length > 0 && (
              <span className="flex items-center gap-1">
                <Link2 className="size-3" />
                {links.length} {links.length === 1 ? 'link' : 'links'}
              </span>
            )}
          </Link>
        )}
        {!!memory.tags.length && (
          <div className="flex flex-wrap items-center gap-1">
            {memory.tags.slice(0, 5).map((tag, i) => (
              <Badge key={i} variant="secondary">
                {tag}
              </Badge>
            ))}
            {memory.tags.length > 5 && (
              <Link
                to="/memories/$id"
                params={{ id: memory.id }}
                className="px-1 text-xs text-muted-foreground"
              >
                +{memory.tags.length - 5}
              </Link>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
