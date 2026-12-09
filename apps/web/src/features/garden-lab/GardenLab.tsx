import { useState } from 'react';
import { gardenTemplates, normalizeBlockQuery } from '../garden-ui/catalog';
import { LabPreview } from './LabPreview';

export function GardenLab() {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const matches = gardenTemplates.map((template, index) => ({ template, index })).filter(
    ({ template }) => normalizeBlockQuery(template.label + ' ' + template.category).includes(normalizeBlockQuery(query)),
  );
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Garden UI</p>
        <h1 className="text-2xl font-semibold tracking-tight">Garden Lab</h1>
        <p className="text-sm text-muted-foreground">Explore os componentes do Jardim.</p>
      </header>
      <div className="grid gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="space-y-3">
          <input aria-label="Buscar componentes" placeholder="Buscar componentes" value={query} onChange={(event) => setQuery(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <nav aria-label="Componentes" className="grid max-h-64 gap-1 overflow-auto md:max-h-none">
            {matches.map(({ template, index }) => (
              <button key={index} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)} className="rounded-lg px-3 py-2 text-left text-sm hover:bg-muted aria-pressed:bg-muted aria-pressed:font-semibold">
                {template.label}<span className="ml-2 text-xs text-muted-foreground">{template.category}</span>
              </button>
            ))}
            {!matches.length && <p className="text-sm text-muted-foreground">Nenhum componente encontrado.</p>}
          </nav>
        </aside>
        <LabPreview key={selected} index={selected} />
      </div>
    </main>
  );
}
