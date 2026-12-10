import { Link } from '@tanstack/react-router';
import { BookOpen, ArrowUpRight } from 'lucide-react';
import type { GardenBlock } from './schema';

export function BibleReferenceWidget({ block }: { block: Extract<GardenBlock, { type: 'bible-reference' }> }) {
  const label = block.title ?? block.book.replaceAll('-', ' ') + ' ' + block.chapter + (block.verses ? ':' + block.verses : '');
  const params = { book: block.book, chapter: String(block.chapter) };
  const search = { edition: block.edition };
  const content = <><BookOpen className="size-5 shrink-0" /><span className="min-w-0 flex-1"><span className="block font-medium capitalize">{label}</span><span className="block text-xs text-muted-foreground">Abrir no Scriptorium</span></span><ArrowUpRight className="size-4 shrink-0" /></>;
  const className = 'flex items-center gap-3 rounded-lg border border-border bg-card p-3 text-foreground hover:bg-accent';
  return block.verses
    ? <Link to="/fe/biblia/$book/$chapter/$verses" params={{...params,verses:block.verses}} search={search} className={className}>{content}</Link>
    : <Link to="/fe/biblia/$book/$chapter" params={params} search={search} className={className}>{content}</Link>;
}
