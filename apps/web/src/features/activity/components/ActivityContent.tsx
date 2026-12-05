import { useState } from 'react';
import { ArrowUpRight, Image } from 'lucide-react';
import { useModules } from '../../../hooks/useModules';
import { isPreview } from '../../../utils/preview';
import { useActivityPreview } from '../hooks/useActivityPreview';
import type { ActivityPresentation } from '../lib/presentation';
import type { ActivityRecord } from '../lib/types';
import { ActivityThumbnail } from './ActivityThumbnail';

export function ActivityContent({
  item,
  presentation,
}: {
  item: ActivityRecord;
  presentation: ActivityPresentation;
}) {
  const { richCards, providers } = useModules();
  const [requested, setRequested] = useState(false);
  const allowed =
    !isPreview && richCards && providers[presentation.provider] && Boolean(presentation.previewUrl);
  const active = allowed && Boolean(presentation.automatic || requested);
  const { ref, metadata, loading } = useActivityPreview(presentation.previewUrl, active);
  const title =
    presentation.context || presentation.kind === 'repository'
      ? presentation.title
      : metadata?.title && metadata.title !== metadata.host
        ? metadata.title
        : presentation.title;
  const description =
    presentation.kind === 'file' || presentation.kind === 'folder'
      ? undefined
      : metadata?.description;
  const body = (
    <>
      <ActivityThumbnail kind={presentation.kind} image={metadata?.image} loading={loading} />
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-start gap-1.5">
          <span className="line-clamp-3 min-w-0 flex-1 break-words text-sm font-semibold leading-snug sm:text-base">
            {title}
          </span>
          {presentation.href && (
            <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          )}
        </span>
        {presentation.context && (
          <span className="block break-all text-xs leading-relaxed text-muted-foreground">
            {presentation.context}
          </span>
        )}
        {description && (
          <span className="line-clamp-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {description}
          </span>
        )}
        {!presentation.context && title !== presentation.title && !description && (
          <span className="line-clamp-2 break-words text-xs text-muted-foreground">
            {presentation.title}
          </span>
        )}
        {presentation.host !== item.product && (
          <span className="block truncate text-[11px] text-muted-foreground">
            {presentation.host}
          </span>
        )}
      </span>
    </>
  );
  return (
    <div ref={ref} className="min-w-0 space-y-2">
      {presentation.href ? (
        <a
          href={presentation.href}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-w-0 items-start gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {body}
        </a>
      ) : (
        <div className="flex min-w-0 items-start gap-3">{body}</div>
      )}
      {allowed && !active && (
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-xs text-primary focus-visible:ring-2 focus-visible:ring-primary"
          onClick={() => setRequested(true)}
        >
          <Image className="size-3.5" /> Carregar preview
        </button>
      )}
    </div>
  );
}
