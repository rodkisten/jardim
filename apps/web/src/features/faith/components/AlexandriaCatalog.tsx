import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button, Input } from '@rodkisten/girassol/react';

type Candidate = { url: string; title: string; format: string };

export function AlexandriaCatalog({ onChoose, disabled }: { onChoose: (url: string) => void; disabled: boolean }) {
  const [url, setUrl] = useState('');
  const [filter, setFilter] = useState('');
  const discovery = useMutation({
    mutationFn: async (value: string): Promise<{ items: Candidate[] }> => {
      const response = await fetch('/faith/alexandria/discover', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: value }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(typeof result?.error === 'string' ? result.error : 'Não foi possível consultar o catálogo.');
      }
      return response.json();
    },
  });
  const items = discovery.data?.items.filter(item => (item.title + ' ' + item.url).toLowerCase().includes(filter.toLowerCase())) ?? [];
  return (
    <details className="mt-3 rounded-xl border border-border p-3">
      <summary className="cursor-pointer text-sm font-semibold">Explorar catálogo de obras</summary>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); discovery.mutate(url.trim()); }}>
        <Input type="url" required value={url} placeholder="URL do catálogo" onChange={event => setUrl(event.target.value)} />
        <Button type="submit" disabled={disabled || discovery.isPending || !url.trim()}>Descobrir obras</Button>
      </form>
      {discovery.data && <div className="mt-3 space-y-2">
        <Input value={filter} placeholder="Filtrar obras" onChange={event => setFilter(event.target.value)} />
        <p className="text-xs text-muted-foreground">{items.length} links candidatos</p>
        <div className="max-h-72 space-y-2 overflow-auto">
          {items.map(item => <div key={item.url} className="rounded-lg border border-border p-2">
            <p className="break-all text-sm">{item.title || item.url}</p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{item.format.toUpperCase()}</span>
              <Button type="button" disabled={disabled} onClick={() => onChoose(item.url)}>Selecionar</Button>
            </div>
          </div>)}
        </div>
      </div>}
      <p role="status" className="text-xs text-muted-foreground">{discovery.isPending ? 'Consultando…' : discovery.error?.message}</p>
    </details>
  );
}
