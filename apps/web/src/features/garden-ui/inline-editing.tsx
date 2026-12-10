import { createContext, useContext, type ReactNode } from 'react';

type EditContext = { update: (path: string, value: unknown) => void };
const InlineContext = createContext<EditContext | null>(null);

export function GardenInlineProvider({ update, children }: EditContext & { children: ReactNode }) {
  return <InlineContext.Provider value={{ update }}>{children}</InlineContext.Provider>;
}

export function EditableText({ path, value }: { path: string; value: string }) {
  const editor = useContext(InlineContext);
  if (!editor) return <>{value}</>;
  return <span contentEditable="plaintext-only" suppressContentEditableWarning role="textbox" aria-label={path} className="rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" onKeyDown={(event) => {
    event.stopPropagation();
    if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
    if (event.key === 'Escape') { event.currentTarget.textContent = value; event.currentTarget.blur(); }
  }} onBlur={(event) => {
    const next = event.currentTarget.textContent ?? '';
    if (next !== value) editor.update(path, next);
  }}>{value}</span>;
}

export function EditableNumber({ path, value }: { path: string; value: number }) {
  const editor = useContext(InlineContext);
  if (!editor) return <>{value.toLocaleString('pt-BR')}</>;
  return <span contentEditable="plaintext-only" suppressContentEditableWarning role="textbox" aria-label={path} inputMode="decimal" className="rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-ring" onKeyDown={(event) => {
    event.stopPropagation();
    if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
    if (event.key === 'Escape') { event.currentTarget.textContent = String(value); event.currentTarget.blur(); }
  }} onBlur={(event) => {
    const raw = (event.currentTarget.textContent ?? '').trim();
    const next = Number(raw.replace(',', '.'));
    if (raw && Number.isFinite(next) && next !== value) editor.update(path, next);
    else event.currentTarget.textContent = String(value);
  }}>{value}</span>;
}
