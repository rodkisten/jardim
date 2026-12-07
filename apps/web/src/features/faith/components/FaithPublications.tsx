import { useMemories } from '../../../hooks/useMemories';
import { GardenMarkdown } from '../../garden-ui/GardenMarkdown';

export function FaithPublications({ tag, empty }: { tag: string; empty: string }) {
  const { memories } = useMemories();
  const publications = memories.filter((memory) => memory.tags.includes(tag));
  return (
    <section className="min-w-0 space-y-4">
      {publications.length === 0 && <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">{empty}</p>}
      {publications.map((memory) => (
        <details key={memory.id} className="min-w-0 rounded-xl border border-border bg-card p-4">
          <summary className="cursor-pointer font-semibold">{memory.title}</summary>
          <div className="prose mt-4 min-w-0 max-w-none dark:prose-invert">
            <GardenMarkdown source={memory.body ?? ''} scope={String(memory.id)} />
          </div>
        </details>
      ))}
    </section>
  );
}
