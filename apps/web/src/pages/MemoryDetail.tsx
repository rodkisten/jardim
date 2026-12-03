import '../components/media-motion.css';
import { PetalasReader } from '../components/PetalasReader';
import { memoryTransitionName, memoryTransitionEnabled } from '../utils/memory-transition';
import { SurfaceReveal } from '../components/SurfaceState';
import { SentioPanel } from '../components/SentioPanel';
import { inlineMediaIds } from '../utils/inline-media';
import { MemoryActions } from '../components/MemoryActions';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { selectTimelineContext } from '../utils/timeline-context';
import { Link, useSearch } from '@tanstack/react-router';
import { HashtagMemories, Hashtag } from '../components/Hashtag';
import { useMemo } from 'react';
import { buildHashtagIndex, memoryHashtags } from '../utils/hashtags';
import { useMemories } from '../hooks/useMemories';
import { RichMemory } from '../features/memory/components/RichMemory';
import { Attachment } from '../components/Attachment';
import { attachmentIds } from '../utils/attachments';
export function MemoryDetail({ id }: { id: string }) {
  const { memories: all, loading, error } = useMemories();
  const hashtagIndex = useMemo(() => buildHashtagIndex(all), [all]);
  const { context, reader } = useSearch({ from: '/memories/$id' });
  const filtered = selectTimelineContext(all, context ?? {}, Intl.DateTimeFormat().resolvedOptions().timeZone);
  const memories = filtered.some(item => item.id === id) ? filtered : all;
  const index = memories.findIndex((item) => item.id === id);
  const memory = memories[index];
  const newer = index > 0 ? memories[index - 1] : undefined;
  const older = index >= 0 ? memories[index + 1] : undefined;
  return (
    <article className="jardim-memory-detail mx-auto min-w-0 max-w-2xl space-y-5">
      <Link
        viewTransition={memoryTransitionEnabled()}
        to="/timeline"
        search={context ?? {}}
        className="inline-flex min-h-11 items-center gap-2 text-sm text-primary"
      >
        <CalendarDays className="size-4" aria-hidden="true" /> Voltar à timeline
      </Link>
      <SurfaceReveal loading={loading && !error} label="Carregando memória">
        {error ? (
          <p role="alert">{error}</p>
        ) : loading ? null : !memory ? (
          <p>Memória indisponível neste dispositivo.</p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              {new Date(memory.createdAt).toLocaleString('pt-BR')}
            </p>
            <h1
              style={{ viewTransitionName: memoryTransitionName(memory.id) }}
              className="jardim-memory-transition-title jardim-editorial break-words text-4xl"
            >
              {memory.title}
            </h1>
            <div className="jardim-memory-body">
              <MemoryActions key={memory.id} memory={memory}>
                <HashtagMemories.Provider value={hashtagIndex}><PetalasReader><RichMemory memory={memory} /></PetalasReader></HashtagMemories.Provider>
                <div className="petalas-extras space-y-3">
                <SentioPanel key={memory.id} memory={memory} />
                <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {attachmentIds(memory.body)
                    .filter((id) => !inlineMediaIds(memory.richDocument).has(id))
                    .map((id) => (
                      <Attachment key={id} id={id} />
                    ))}
                </section>
                <div className="flex flex-wrap gap-1">
                  {memoryHashtags(memory).map(tag => <Hashtag key={tag} tag={tag} label={'#'+tag} index={hashtagIndex}/>)}
                </div>
              </div></MemoryActions>
            </div>
            <nav
              aria-label="Memórias vizinhas"
              className="grid grid-cols-2 gap-2 border-t border-border pt-4"
            >
              {[
                { item: newer, label: context?.sort === 'oldest' ? 'Mais antiga' : 'Mais recente', Icon: ChevronLeft },
                { item: older, label: context?.sort === 'oldest' ? 'Mais recente' : 'Mais antiga', Icon: ChevronRight },
              ].map(({ item, label, Icon }) =>
                item ? (
                  <Link
                    key={label}
                    to="/memories/$id"
                    params={{ id: item.id }}
                    search={{ context, reader: reader === 'focus' ? reader : undefined }}
                    viewTransition={memoryTransitionEnabled()}
                    resetScroll
                    className="min-w-0 rounded-xl border border-border bg-card p-3 focus-visible:outline-primary"
                  >
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      {label}
                    </span>
                    <span className="mt-1 block truncate text-sm font-medium">{item.title}</span>
                    <time className="text-xs text-muted-foreground" dateTime={item.createdAt}>
                      {new Date(item.createdAt).toLocaleDateString('pt-BR')}
                    </time>
                  </Link>
                ) : (
                  <div
                    key={label}
                    className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground"
                  >
                    {Icon === ChevronLeft ? 'Início dos registros' : 'Fim dos registros'}
                  </div>
                ),
              )}
            </nav>
            <p className="text-center text-xs text-muted-foreground">
              {index + 1} de {memories.length} memórias
            </p>
          </>
        )}
      </SurfaceReveal>
    </article>
  );
}
