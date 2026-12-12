import { normalizeOcrText } from '../utils/image-ocr-index';

/** Render matching token prefixes as text nodes, never as injected HTML. */
export function SearchHighlight({ text, query }: { text: string; query: string }) {
  const terms = (normalizeOcrText(query).match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).slice(0, 16);
  if (!terms.length) return <>{text}</>;
  return <>{text.split(/([\p{L}\p{N}\p{M}]+)/gu).map((part, index) =>
    index % 2 === 1 && terms.some(term => normalizeOcrText(part).startsWith(term))
      ? <mark key={index} className="rounded-sm bg-primary/15 text-inherit decoration-primary">{part}</mark>
      : part
  )}</>;
}
