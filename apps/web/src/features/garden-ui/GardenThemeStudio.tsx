import { useState } from 'react';
import { gardenMarkdownParts, removeGardenBlocks } from '../../utils/markdown-engine';
import { readTheme, themeSchema } from './GardenMarkdown';
import type { z } from 'zod';

type Theme = z.infer<typeof themeSchema>;
const presets = [
  { name: 'Girassol', primary: '#F5D460', card: '#22211E' },
  { name: 'Lavanda', primary: '#BBA1EF', card: '#211D2D' },
  { name: 'Floresta', primary: '#80CBA0', card: '#192822' },
  { name: 'Oceano', primary: '#80BDF5', card: '#192530' },
  { name: 'Rosa', primary: '#E68DA8', card: '#30212A' },
];
const defaults: Theme = { type: 'theme', primary: '#F5D460', primaryForeground: '#171717', card: '#22211E', foreground: '#F5F5F5', muted: '#343434', mutedForeground: '#BDBDBD', border: '#444444' };

export function GardenThemeStudio({ source, onChange }: { source: string; onChange: (source: string) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Theme>(defaults);
  const existing = gardenMarkdownParts(source).find(part => part.type === 'garden' && readTheme(part.source)?.success);
  function begin() {
    const parsed = existing?.type === 'garden' ? readTheme(existing.source) : undefined;
    setDraft(parsed?.success ? parsed.data : defaults);
    setOpen(true);
  }
  function apply() {
    const fence = '```garden\n' + JSON.stringify(draft, null, 2) + '\n```\n\n';
    onChange(fence + removeGardenBlocks(source, value => readTheme(value)?.success === true).trimStart());
    setOpen(false);
  }
  return <div className="border-b border-border/50 p-2 text-sm">
    <button type="button" className="rounded-md px-3 py-2 text-muted-foreground hover:bg-muted" onClick={() => open ? setOpen(false) : begin()}>Tema dos componentes</button>
    {open && <div className="space-y-3 p-2">
      <div className="flex flex-wrap gap-2">{presets.map(preset => <button key={preset.name} type="button" className="rounded-md border border-border px-2 py-1" onClick={() => setDraft({...defaults, primary: preset.primary, card: preset.card})}>{preset.name}</button>)}</div>
      <div className="grid grid-cols-2 gap-2">{(['primary','primaryForeground','card','foreground','muted','mutedForeground','border'] as const).map(key => <label key={key} className="flex items-center justify-between gap-2 text-xs">{key}<input type="color" value={draft[key] ?? defaults[key] ?? '#000000'} onChange={event => setDraft(old => ({...old, [key]: event.target.value}))}/></label>)}</div>
      <div className="rounded-xl border p-3" style={{background: draft.card, color: draft.foreground, borderColor: draft.border}}><div className="text-xs">Prévia da paleta</div><div className="text-2xl font-semibold" style={{color: draft.primary}}>75%</div><div className="h-2 rounded-full" style={{background: draft.muted}}><div className="h-2 w-3/4 rounded-full" style={{background: draft.primary}}/></div></div>
      <div className="flex flex-wrap gap-2"><button type="button" className="rounded-md bg-primary px-3 py-2 text-primary-foreground" onClick={apply}>Aplicar tema</button><button type="button" className="rounded-md border border-border px-3 py-2" onClick={() => { onChange(removeGardenBlocks(source, value => readTheme(value)?.success === true)); setOpen(false); }}>Restaurar tema global</button></div>
    </div>}
  </div>;
}
