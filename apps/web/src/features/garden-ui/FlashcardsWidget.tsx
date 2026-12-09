import { useState } from 'react';
import type { GardenBlock } from './schema';

export function FlashcardsWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: 'flashcards' }>;
}) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const card = block.cards[index];
  function move(offset: number) {
    setIndex((current) => Math.max(0, Math.min(block.cards.length - 1, current + offset)));
    setRevealed(false);
  }
  return (
    <section className="space-y-3 rounded-xl border border-border p-3">
      <header className="flex justify-between gap-2">
        <h3 className="text-sm font-medium">{block.title}</h3>
        <span className="text-xs tabular-nums text-muted-foreground">
          {index + 1}/{block.cards.length}
        </span>
      </header>
      <button
        type="button"
        aria-pressed={revealed}
        onClick={() => setRevealed(!revealed)}
        className="flex min-h-40 w-full flex-col items-center justify-center gap-3 rounded-lg border border-border bg-muted p-4 text-center"
      >
        <span className="text-xs uppercase tracking-wide text-muted-foreground">
          {revealed ? 'Resposta' : 'Pergunta'}
        </span>
        <span className="whitespace-pre-wrap break-words font-medium">
          {revealed ? card.answer : card.question}
        </span>
        <span className="text-xs text-muted-foreground">
          {revealed ? 'Ver pergunta' : 'Revelar resposta'}
        </span>
      </button>
      <nav aria-label="Navegação dos cartões" className="flex justify-between gap-2">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => move(-1)}
          className="rounded-md border border-border px-3 py-2 text-xs disabled:opacity-40"
        >
          Anterior
        </button>
        <button
          type="button"
          disabled={index === block.cards.length - 1}
          onClick={() => move(1)}
          className="rounded-md border border-border px-3 py-2 text-xs disabled:opacity-40"
        >
          Próximo
        </button>
      </nav>
    </section>
  );
}
