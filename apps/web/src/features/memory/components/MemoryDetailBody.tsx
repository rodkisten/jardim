import { Squircle } from "../../../components/ui/squircle";
import { DisplayDate } from "../../../components/DisplayDate";
import { PetalasReader } from "../../../components/PetalasReader";
import { memoryTransitionName } from "../../../utils/memory-transition";
import { SentioPanel } from "../../../components/SentioPanel";
import { inlineMediaIds } from "../../../utils/inline-media";
import {
  hasGardenMarkdown,
  markdownMediaIds,
} from "../../../utils/markdown-engine";
import { MemoryActions } from "./MemoryActions";
import { HashtagMemories, Hashtag } from "../../../components/Hashtag";
import { memoryHashtags } from "../../../utils/hashtags";
import { RichMemory } from "./RichMemory";
import { Attachment } from "../../../components/Attachment";
import { attachmentIds } from "../../../utils/attachments";
import type { useMemoryDetail } from "../hooks/useMemoryDetail";
type Model = ReturnType<typeof useMemoryDetail>;
export function MemoryDetailBody({
  memory,
  hashtagIndex,
}: {
  memory: NonNullable<Model["memory"]>;
  hashtagIndex: Model["hashtagIndex"];
}) {
  const inlineIds = inlineMediaIds(memory.richDocument);
  if (!memory.richDocument || hasGardenMarkdown(memory.body))
    for (const id of markdownMediaIds(memory.body)) inlineIds.add(id);
  return (
    <>
      <p className="text-xs text-muted-foreground">
        {<DisplayDate value={memory.createdAt} />}
      </p>
      <Squircle className="jardim-memory-body border border-border/60 bg-card p-3 sm:p-4">
        <MemoryActions key={memory.id} memory={memory}>
          {(actions) => (
            <>
              <div className="flex items-center justify-between gap-2">
                {memory.title && (
                  <h1
                    style={{
                      viewTransitionName: memoryTransitionName(memory.id),
                    }}
                    className="jardim-memory-transition-title jardim-editorial min-w-0 break-words jardim-reading-title leading-tight"
                  >
                    {memory.title}
                  </h1>
                )}
                {actions}
              </div>
              <HashtagMemories.Provider value={hashtagIndex}>
                <PetalasReader>
                  <RichMemory memory={memory} />
                </PetalasReader>
              </HashtagMemories.Provider>
              <div className="petalas-extras space-y-3">
                {!memory.tags.some((tag) =>
                  ["project-radar", "engenharia"].includes(tag),
                ) && <SentioPanel key={memory.id} memory={memory} />}
                <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {attachmentIds(memory.body)
                    .filter((id) => !inlineIds.has(id))
                    .map((id) => (
                      <Attachment key={id} id={id} />
                    ))}
                </section>
                <div className="flex flex-wrap gap-1">
                  {memoryHashtags(memory).map((tag) => (
                    <Hashtag
                      key={tag}
                      tag={tag}
                      label={"#" + tag}
                      index={hashtagIndex}
                    />
                  ))}
                </div>
              </div>
            </>
          )}
        </MemoryActions>
      </Squircle>
    </>
  );
}
