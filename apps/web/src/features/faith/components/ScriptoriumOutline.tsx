import { useState } from 'react';
import { Input } from '@rodkisten/girassol/react';

type OutlineUnit = { id: number; reference: string; body: string };

function headingDepth(reference: string) {
  const last = reference.split(' / ').at(-1) ?? '';
  if (/^(?:(?:PRIMEIRA|SEGUNDA|TERCEIRA|QUARTA) PARTE|PARTE\s+[IVX\d]+)\b/i.test(last)) return 0;
  if (/SEC[ÇC][ÃA]O/i.test(last)) return 1;
  if (/^CAP[ÍI]TULO\b/i.test(last)) return 2;
  if (/^ARTIGO\s+\d+/i.test(last)) return 3;
  return -1;
}

/** Navigate loaded units without replacing the annotated reader. */
export function ScriptoriumOutline({ units }: { units: OutlineUnit[] }) {
  const [filter, setFilter] = useState('');
  const headings = units.filter(unit => headingDepth(unit.reference) >= 0);
  const canonical = units.filter(unit => /^§\d+$/.test(unit.reference));
  if (!headings.length && !canonical.length) return null;
  const needle = filter.trim().toLocaleLowerCase('pt-BR');
  const visible = needle ? [...headings, ...canonical].filter(unit => unit.reference.toLocaleLowerCase('pt-BR').includes(needle)).slice(0, 100) : headings;
  return (
    <details className="rounded-xl border border-border p-3">
      <summary className="cursor-pointer text-sm font-medium">Sumário da leitura</summary>
      <div className="mt-3 space-y-2">
        <Input aria-label="Buscar referência carregada" placeholder="Buscar capítulo ou §2052" value={filter} onChange={event => setFilter(event.target.value)} />
        <nav aria-label="Referências carregadas" className="max-h-72 space-y-1 overflow-y-auto">
          {visible.map(unit => (
            <a key={unit.id} href={'#scriptorium-unit-' + unit.id} style={{ paddingInlineStart: Math.max(0, headingDepth(unit.reference)) * 12 }} className="block rounded px-2 py-2 text-sm hover:bg-muted">
              {unit.reference.split(' / ').at(-1)}
            </a>
          ))}
          {!visible.length && <p className="text-xs text-muted-foreground">Nenhuma referência encontrada nas páginas carregadas.</p>}
        </nav>
        <p className="text-xs text-muted-foreground">O sumário acompanha as páginas carregadas no leitor.</p>
      </div>
    </details>
  );
}
