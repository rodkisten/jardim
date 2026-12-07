import { useSearch } from '@tanstack/react-router';
import { PetalasReader } from '../../../components/PetalasReader';
import { memoryTransitionName } from '../../../utils/memory-transition';
import { SentioPanel } from '../../../components/SentioPanel';
import { inlineMediaIds } from '../../../utils/inline-media';
import { MemoryActions } from './MemoryActions';
import { HashtagMemories, Hashtag } from '../../../components/Hashtag';
import { memoryHashtags } from '../../../utils/hashtags';
import { RichMemory } from './RichMemory';
import { Attachment } from '../../../components/Attachment';
import { attachmentIds } from '../../../utils/attachments';
import type { useMemoryDetail } from '../hooks/useMemoryDetail';
type Model = ReturnType<typeof useMemoryDetail>;
export function MemoryDetailBody({
  memory,
  hashtagIndex,
}: {
  memory: NonNullable<Model['memory']>;
  hashtagIndex: Model['hashtagIndex'];
}) {
  const { mode } = useSearch({ from: '/memories/$id' });
  return (
    <>
      <p className="text-xs text-muted-foreground">
        {new Date(memory.createdAt).toLocaleString('pt-BR', {
          dateStyle: 'medium',
          timeStyle: 'short',
        })}
      </p>
      {mode !== 'edit' && memory.title.trim() && (
        <h1
          style={{ viewTransitionName: memoryTransitionName(memory.id) }}
          className="jardim-memory-transition-title jardim-editorial break-words text-2xl leading-tight sm:text-3xl"
        >
          {memory.title}
        </h1>
      )}
      <div className="jardim-memory-body">
        <MemoryActions key={memory.id} memory={memory}>
          {(actions) => (
            <>
              <HashtagMemories.Provider value={hashtagIndex}>
                <PetalasReader actions={actions}>
                  <RichMemory memory={memory} />
                </PetalasReader>
              </HashtagMemories.Provider>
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
                  {memoryHashtags(memory).map((tag) => (
                    <Hashtag key={tag} tag={tag} label={'#' + tag} index={hashtagIndex} />
                  ))}
                </div>
              </div>
            </>
          )}
        </MemoryActions>
      </div>
    </>
  );
}
