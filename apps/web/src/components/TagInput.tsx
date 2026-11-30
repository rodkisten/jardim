import { useState } from 'react';
import { X } from 'lucide-react';

export function TagInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [pending, setPending] = useState('');
  const tags = value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
  function commit(raw: string) {
    const next = raw
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (next.length) onChange([...new Set([...tags, ...next])].join(', '));
    setPending('');
  }
  return (
    <div className="space-y-1">
      <label htmlFor="memory-tags" className="text-xs text-muted-foreground">
        Tags
      </label>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-lg border border-border p-2 focus-within:border-primary">
        {tags.map((tag, index) => (
          <span
            key={index}
            className="inline-flex max-w-full items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-sm text-primary"
          >
            <span className="break-all">{tag}</span>
            <button
              type="button"
              aria-label={'Remover ' + tag}
              className="shrink-0 rounded-full p-1 hover:bg-primary/20"
              onClick={() => onChange(tags.filter((_, i) => i !== index).join(', '))}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          id="memory-tags"
          value={pending}
          placeholder="Adicionar tag…"
          autoCapitalize="none"
          autoComplete="off"
          className="min-w-24 flex-1 bg-transparent p-1 text-base outline-none"
          onBlur={() => commit(pending)}
          onChange={(event) => {
            const raw = event.target.value;
            if (raw.includes(',')) commit(raw);
            else setPending(raw);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Enter') {
              event.preventDefault();
              commit(pending);
            }
            if (event.key === 'Backspace' && !pending && tags.length)
              onChange(tags.slice(0, -1).join(', '));
          }}
        />
      </div>
    </div>
  );
}
