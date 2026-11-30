import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Search, ArrowUpRight, BookOpen, X } from 'lucide-react';
import { modules, useModules } from '../hooks/useModules';
import { useMemories } from '../hooks/useMemories';

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const shortcuts = [{ path: '/', label: 'Hoje', description: 'Página inicial' }, { path: '/settings', label: 'Configurações', description: 'Personalizar Jardim' }, { path: '/search', label: 'Busca completa', description: 'Pesquisar todas as memórias' }, { path: '/inbox', label: 'Inbox', description: 'Caixa de entrada' }] as const;

export function JardimCommand() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const preferences = useModules();
  const navigate = useNavigate();
  const { memories } = useMemories();
  const term = normalize(query.trim());
  const destinations = [...shortcuts, ...modules.filter((module) => preferences.modules[module.id])];
  const actions = destinations.filter((item) => normalize(item.label + ' ' + item.description).includes(term)).map((item) => ({
    key: item.path, label: item.label, description: item.description, run: () => void navigate({ to: item.path }),
  }));
  const results = term ? memories.filter((memory) => normalize(memory.title + ' ' + memory.body + ' ' + memory.tags.join(' ')).includes(term)).slice(0, 8) : [];
  const entries = [...actions, ...results.map((memory) => ({ key: memory.id, label: memory.title, description: memory.tags.join(' · ') || 'Memória', run: () => void navigate({ to: '/memories/$id', params: { id: memory.id } }) }))];
  const current = Math.min(selected, Math.max(0, entries.length - 1));
  function activate(index: number) {
    const entry = entries[index];
    if (!entry) return;
    setOpen(false);
    entry.run();
  }
  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener('keydown', keyboard);
    return () => window.removeEventListener('keydown', keyboard);
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) { element.showModal(); input.current?.focus(); }
    if (!open && element.open) element.close();
  }, [open]);
  return <>
    <button type="button" aria-label="Abrir busca global" onClick={() => setOpen(true)} className="ml-auto flex items-center gap-2 rounded-lg p-2 text-muted-foreground"><Search className="size-5" /><kbd className="hidden rounded border border-border px-1 text-xs sm:inline">⌘K</kbd></button>
    <dialog ref={dialog} onClose={() => { setOpen(false); setQuery(''); setSelected(0); }} className="fixed inset-x-0 top-[max(12px,env(safe-area-inset-top))] m-auto max-h-[80dvh] w-[calc(100%-24px)] max-w-lg overflow-hidden rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/60" aria-label="Jardim Command">
      <div className="flex items-center gap-3 border-b border-border p-3">
        <Search className="size-5 shrink-0 text-primary" />
        <input ref={input} aria-label="Pesquisar comandos e memórias" value={query} onChange={(event) => { setQuery(event.target.value); setSelected(0); }} placeholder="O que você procura?" className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none" onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setSelected(Math.max(0, Math.min(entries.length - 1, current + (event.key === 'ArrowDown' ? 1 : -1)))); }
          if (event.key === 'Enter') { event.preventDefault(); activate(current); }
        }} />
        <button type="button" aria-label="Fechar" onClick={() => setOpen(false)} className="rounded-lg p-2"><X className="size-5" /></button>
      </div>
      <div className="max-h-[60dvh] space-y-1 overflow-y-auto p-2">
        {entries.map((entry, index) => <button key={entry.key} type="button" onClick={() => activate(index)} className={'flex w-full items-center gap-3 rounded-xl p-3 text-left ' + (index === current ? 'bg-muted' : '')}>
          <BookOpen className="size-4 shrink-0 text-primary" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{entry.label}</span><span className="block truncate text-xs text-muted-foreground">{entry.description}</span></span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground" />
        </button>)}
        {!entries.length && <p className="p-5 text-center text-sm text-muted-foreground">Nenhum resultado encontrado.</p>}
      </div>
      <p className="border-t border-border p-3 text-xs text-muted-foreground">↑ ↓ Navegar · Enter Abrir · Esc Fechar</p>
    </dialog>
  </>;
}
