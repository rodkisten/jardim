import '../components/media-motion.css';
import { memoryTransitionName, memoryTransitionEnabled } from '../utils/memory-transition';
import { SurfaceReveal } from '../components/SurfaceState';
import { SentioPanel } from '../components/SentioPanel';
import { inlineMediaIds } from '../utils/inline-media';
import { MemoryActions } from '../components/MemoryActions';
import { Link } from '@tanstack/react-router';
import { Badge } from '@rodkisten/girassol/react';
import { useMemories } from '../hooks/useMemories';
import { RichMemory } from '../components/RichMemory';
import { Attachment } from '../components/Attachment';
import { attachmentIds } from '../utils/attachments';
export function MemoryDetail({ id }: { id: string }) {
  const { memories, loading, error } = useMemories();
  const memory = memories.find((item) => item.id === id);
  return (
    <article className="jardim-memory-detail mx-auto min-w-0 max-w-2xl space-y-5">
      <Link viewTransition={memoryTransitionEnabled()} to="/timeline" className="text-sm text-primary">
        Voltar à timeline
      </Link>
      <SurfaceReveal loading={loading && !error} label="Carregando memória">
      {error ? (
        <p role="alert">{error}</p>
      ) : loading ? (
        null
      ) : !memory ? (
        <p>Memória indisponível neste dispositivo.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {new Date(memory.createdAt).toLocaleString('pt-BR')}
          </p>
          <h1 style={{ viewTransitionName: memoryTransitionName(memory.id) }} className="jardim-memory-transition-title jardim-editorial break-words text-4xl">{memory.title}</h1>
          <div className="jardim-memory-body"><MemoryActions key={memory.id} memory={memory}>
          <RichMemory memory={memory} />
          <SentioPanel key={memory.id} memory={memory} />
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {attachmentIds(memory.body)
              .filter((id) => !inlineMediaIds(memory.richDocument).has(id))
              .map((id) => (
                <Attachment key={id} id={id} />
              ))}
          </section>
          <div className="flex flex-wrap gap-1">
            {memory.tags.map((tag, i) => (
              <Badge key={i} variant="secondary">
                {tag}
              </Badge>
            ))}
          </div>
          </MemoryActions></div>
        </>
      )}
      </SurfaceReveal>
    </article>
  );
}
