import { Link } from '@tanstack/react-router';
import { BookOpen } from 'lucide-react';
import { SearchHighlight } from '../../../components/SearchHighlight';
import type { LibrarySearchHit } from '../../../utils/use-cloud-ocr-search';

export function LibrarySearchResults({ hits, query }: { hits: LibrarySearchHit[]; query: string }) {
  if (!hits.length) return null;
  return <section className="space-y-2" aria-label="Alexandria">
    <h2 className="flex items-center gap-2 text-sm font-medium"><BookOpen className="size-4" /> Alexandria</h2>
    {hits.map(hit => <Link key={hit.editionId + ':' + hit.unitId} to="/faith" search={{ view: 'library', work: hit.workId }} className="block space-y-1 rounded-xl border border-border p-3">
      <span className="block text-sm font-medium"><SearchHighlight text={hit.title} query={query} /></span>
      <span className="block text-xs text-primary">{hit.reference}</span>
      <p className="text-sm text-muted-foreground"><SearchHighlight text={hit.snippet} query={query} /></p>
    </Link>)}
  </section>;
}
