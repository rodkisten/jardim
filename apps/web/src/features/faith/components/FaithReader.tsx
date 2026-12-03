import { Button } from '@rodkisten/girassol/react';
import { ScriptureText } from '../../../components/ScriptureText';
import type { useFaithPage } from '../hooks/useFaithPage';
export function FaithReader({ state }: { state: ReturnType<typeof useFaithPage> }) {
  const { immersive, setImmersive, passages, readingIndex, setReadingIndex, fontSize, setFontSize, date } = state;
  return (
      <article
        className={
          immersive
            ? 'fixed inset-0 z-50 overflow-y-auto bg-background px-5 pb-12 pt-[max(1rem,env(safe-area-inset-top))]'
            : 'space-y-6'
        }
      >
        <div className="mx-auto mb-4 flex max-w-prose justify-end">
          <Button
            variant="outline"
            aria-pressed={immersive}
            onClick={() => setImmersive(!immersive)}
          >
            {immersive ? 'Sair do modo leitura' : 'Modo leitura'}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Leituras do dia">
          {passages.map((entry, i) => (
            <Button
              key={i}
              variant={readingIndex === i ? 'default' : 'outline'}
              onClick={() => setReadingIndex(i)}
            >
              {entry.label.length > 28 ? 'Leitura ' + (i + 1) : entry.label}
            </Button>
          ))}
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            aria-label="Diminuir fonte"
            disabled={fontSize <= 16}
            onClick={() => setFontSize(fontSize - 1)}
          >
            A−
          </Button>
          <Button
            variant="outline"
            aria-label="Aumentar fonte"
            disabled={fontSize >= 28}
            onClick={() => setFontSize(fontSize + 1)}
          >
            A+
          </Button>
        </div>
        {passages[readingIndex] ? (
          <div className="mx-auto max-w-prose space-y-5">
            <h2 className="jardim-editorial text-2xl">{passages[readingIndex].label}</h2>
            <ScriptureText
              key={date + ':' + readingIndex}
              id={date + ':' + readingIndex}
              content={passages[readingIndex].content}
              fontSize={fontSize}
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Leituras indisponíveis nesta data.</p>
        )}
      </article>
  );
}
