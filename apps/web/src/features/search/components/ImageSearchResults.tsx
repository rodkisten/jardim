import { Link } from '@tanstack/react-router';
import { SearchHighlight } from '../../../components/SearchHighlight';
import { ScanText } from 'lucide-react';
import { imageOcrMatch } from '../../../utils/image-ocr-match';
import type { OcrJob, OcrMemory } from '../../../utils/image-ocr-index';

type Props = { memories: (OcrMemory & { title?: string })[]; jobs: OcrJob[]; query: string; cloudMatches: Map<string, { mediaId: string; snippet: string }> }; 

export function ImageSearchResults({ memories, jobs, query, cloudMatches }: Props) {
  if (!query.trim()) return null;
  const matches = memories.flatMap(memory => {
    const match = cloudMatches.get(memory.id) ?? imageOcrMatch(memory, jobs, query);
    return match ? [{ memory, ...match }] : [];
  }).slice(0, 50);
  if (!matches.length) return null;
  return (
    <section className="space-y-2" aria-label="Resultados em imagens">
      <h2 className="flex items-center gap-2 text-sm font-medium">
        <ScanText className="size-4" /> Texto em imagens
      </h2>
      {matches.map(({ memory, mediaId, snippet }) => (
        <article key={memory.id + ':' + mediaId} className="rounded-xl border border-border p-3 space-y-2">
          <Link to="/memories/$id" params={{ id: memory.id }} className="text-sm font-medium text-primary">
            {memory.title || 'Publicação'}
          </Link>
          <p className="text-sm text-muted-foreground break-words"><SearchHighlight text={snippet} query={query} /></p>
          <a href={'/v2/media/' + encodeURIComponent(mediaId)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs text-primary underline">
            Abrir imagem
          </a>
        </article>
      ))}
    </section>
  );
}
