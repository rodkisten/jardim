import { useState } from 'react';
import { X } from 'lucide-react';

export function TagInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [pending, setPending] = useState('');
  const tags = [...new Set(value.split(',').map((tag) => tag.trim()).filter(Boolean))];
  const commit = (text: string) => {
    onChange([...new Set([...tags, ...text.split(',').map((tag) => tag.trim()).filter(Boolean)])].join(', '));
    setPending('');
  };
  return (
    <div className="space-y-2">
      <label htmlFor="diary-tags" className="text-sm font-medium">Tags</label>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-lg border border-border p-2 focus-within:border-primary">
        {tags.map((tag) => (
          <span key={tag} className="inline-flex max-w-full items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs text-primary">
            <span className="truncate">{tag}</span>
            <button type="button" aria-label={'Remover tag ' + tag} onClick={() => onChange(tags.filter((item) => item !== tag).join(', '))}><X className="size-3.5" /></button>
          </span>
        ))}
        <input id="diary-tags" className="min-w-24 flex-1 bg-transparent px-1 py-1 text-base outline-none" placeholder="Adicionar tag…" value={pending}
          onChange={(event) => {
            const text = event.target.value;
            if (!text.includes(',')) { setPending(text); return; }
            const parts = text.split(',');
            const last = parts.pop() ?? '';
            commit(parts.join(','));
            setPending(last);
          }}
          onBlur={() => { if (pending.trim()) commit(pending); }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); commit(pending); }
            else if (event.key === 'Backspace' && !pending && tags.length) onChange(tags.slice(0, -1).join(', '));
          }}
        />
      </div>
      <p className="text-xs text-muted-foreground">Separe as tags por vírgula ou Enter.</p>
    </div>
  );
}
