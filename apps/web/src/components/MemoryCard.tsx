import { Link } from '@tanstack/react-router';
import { Attachment } from './Attachment';
import { attachmentIds } from '../utils/attachments';
import { BookOpen, Music2, Video, CloudSun, Image, ArrowUpRight, Paperclip, Link2 } from 'lucide-react';
import { Badge, Card, CardContent } from '@rodkisten/girassol/react';
import type { Memory } from '@rodkisten/jardim-contracts';
import { memorySource, sources } from '../utils/timeline';

const icons = { diary: BookOpen, youtube: Video, spotify: Music2, culture: Image, weather: CloudSun };
export function MemoryCard({ memory }: { memory: Memory }) {
  const source = memorySource(memory);
  const Icon = icons[source];
  const body = memory.body.replace(/\[anexo:[^\]]+\]/g, '').trim();
  const attachments = [...new Set(attachmentIds(memory.body))];
  const links = [...new Set(body.match(/https?:\/\/[^\s<>]+/g) ?? [])];
  const excerpt = body.replace(/https?:\/\/[^\s<>]+/g, '').trim();
  return (
    <Card className="min-w-0 gap-2 overflow-hidden py-3">
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10"><Icon className="size-4 text-primary" /></span>
          <span className="font-medium">{sources[source]}</span>
          <time className="ml-auto" dateTime={new Date(memory.createdAt).toISOString()}>{new Date(memory.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
        </div>
        <h3 className="jardim-editorial break-words text-xl">
          <Link className="flex items-start justify-between gap-2" to="/memories/$id" params={{ id: memory.id }}>
            <span>{memory.title}</span><ArrowUpRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
          </Link>
        </h3>
        {excerpt && <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{excerpt}</p>}
        {attachments.slice(0, 1).map((id) => <Attachment key={id} id={id} />)}
        {(attachments.length > 0 || links.length > 0) && <Link to="/memories/$id" params={{ id: memory.id }} className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {attachments.length > 0 && <span className="flex items-center gap-1"><Paperclip className="size-3" />{attachments.length} {attachments.length === 1 ? 'anexo' : 'anexos'}</span>}
          {links.length > 0 && <span className="flex items-center gap-1"><Link2 className="size-3" />{links.length} {links.length === 1 ? 'link' : 'links'}</span>}
        </Link>}
        {!!memory.tags.length && <div className="flex flex-wrap items-center gap-1">
          {memory.tags.slice(0, 5).map((tag, i) => <Badge key={i} variant="secondary">{tag}</Badge>)}
          {memory.tags.length > 5 && <Link to="/memories/$id" params={{ id: memory.id }} className="px-1 text-xs text-muted-foreground">+{memory.tags.length - 5}</Link>}
        </div>}
      </CardContent>
    </Card>
  );
}
