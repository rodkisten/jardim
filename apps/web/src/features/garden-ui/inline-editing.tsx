import { createContext, useContext, type ReactNode } from 'react';

type EditContext = { update: (path: string, value: unknown) => boolean };
const InlineContext = createContext<EditContext | null>(null);

export function GardenInlineProvider({ update, children }: EditContext & { children: ReactNode }) {
  return <InlineContext.Provider value={{ update }}>{children}</InlineContext.Provider>;
}

export function EditableText({ path, value }: { path: string; value: string }) {
  const editor = useContext(InlineContext);
  if (!editor) return <>{value}</>;
  return (
    <span
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label={path}
      className="rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        event.stopPropagation();
        if (event.key === 'Enter') {
          event.preventDefault();
          event.currentTarget.blur();
        }
        if (event.key === 'Escape') {
          event.currentTarget.textContent = value;
          event.currentTarget.blur();
        }
      }}
      onBlur={(event) => {
        const next = event.currentTarget.textContent ?? '';
        if (next !== value && !editor.update(path, next)) event.currentTarget.textContent = value;
      }}
    >
      {value}
    </span>
  );
}

export function EditableNumber({ path, value }: { path: string; value: number }) {
  const editor = useContext(InlineContext);
  if (!editor) return <>{value.toLocaleString('pt-BR')}</>;
  return (
    <span
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label={path}
      inputMode="decimal"
      className="rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        event.stopPropagation();
        if (event.key === 'Enter') {
          event.preventDefault();
          event.currentTarget.blur();
        }
        if (event.key === 'Escape') {
          event.currentTarget.textContent = String(value);
          event.currentTarget.blur();
        }
      }}
      onBlur={(event) => {
        const raw = (event.currentTarget.textContent ?? '').trim();
        const next = Number(raw.replace(',', '.'));
        if (!raw || !Number.isFinite(next) || next === value || !editor.update(path, next)) {
          event.currentTarget.textContent = String(value);
        }
      }}
    >
      {value}
    </span>
  );
}

export function useGardenInline() {
  return useContext(InlineContext);
}

export function EditableProgress({
  path,
  value,
  label,
}: {
  path: string;
  value: number;
  label: string;
}) {
  const editor = useGardenInline();
  if (!editor)
    return <progress className="w-full accent-primary" max={1} value={value} aria-label={label} />;
  return (
    <input
      className="w-full accent-primary"
      type="range"
      min={0}
      max={1}
      step={0.01}
      value={value}
      aria-label={label}
      onChange={(event) => editor.update(path, event.currentTarget.valueAsNumber)}
    />
  );
}

export function EditableImage({
  path,
  value,
  className,
}: {
  path: string;
  value: string;
  className: string;
}) {
  const editor = useGardenInline();
  const image = <img src={value} alt="" loading="lazy" className={className} />;
  if (!editor) return image;
  return (
    <button
      type="button"
      aria-label="Substituir imagem"
      onClick={() => {
        const next = window.prompt('URL HTTPS da imagem', value);
        if (next && next !== value) editor.update(path, next);
      }}
    >
      {image}
    </button>
  );
}
