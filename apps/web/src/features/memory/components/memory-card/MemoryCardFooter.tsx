import { Link } from '@tanstack/react-router';
import { Paperclip, Link2 } from 'lucide-react';
import { Badge } from '@rodkisten/girassol/react';
import type { Memory } from '@rodkisten/jardim-contracts';
import type { TimelineSearch } from '../../../../utils/timeline-context';
export function MemoryCardFooter({ memory, context, compact, attachments, links }: { memory: Memory; context?: TimelineSearch; compact: boolean; attachments: string[]; links: string[] }) {
  return (<>
        {(attachments.length > 0 || links.length > 0) && (
          <Link
            to="/memories/$id"
            params={{ id: memory.id }}
                search={{ context }}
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
        {!compact && !!memory.tags.length && (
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
                search={{ context }}
                className="px-1 text-xs text-muted-foreground"
              >
                +{memory.tags.length - 5}
              </Link>
            )}
          </div>
        )}
  </>);
}
