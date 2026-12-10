import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { biblePath, bookSlug, parseVerseRange } from './bible-location';

type Edition = { edition_id: string; title: string; kind: string; label: string };
type Book = { book: string; chapters: number };
type Chapter = { chapter: number };
type Span = { id: number; verse: number; part: string; status: string; sequence: number; source_page: number; unit_id: number };

async function items<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const response = await fetch('/faith/scriptorium' + path, { signal });
  if (!response.ok) throw new Error('Scriptorium indisponível');
  return (await response.json()).items;
}

export function Bible() {
  const location = useLocation();
  const navigate = useNavigate();
  const [, , , slug, chapter, verses] = location.pathname.split('/');
  const search = new URLSearchParams(location.searchStr);
  const catalog = useQuery({ queryKey: ['scriptorium','catalog'], queryFn: ({signal}) => items<Edition>('',signal) });
  const editions = (catalog.data ?? []).filter(e => e.kind === 'bible');
  const edition = search.get('edition') ?? editions[0]?.edition_id ?? '';
  const query = (params: Record<string,string>) => '/bible?' + new URLSearchParams({edition,...params});
  const books = useQuery({queryKey:['bible',edition,'books'], enabled:!!edition, queryFn:({signal})=>items<Book>(query({}),signal)});
  const book = books.data?.find(b=>bookSlug(b.book)===slug)?.book;
  const chapters = useQuery({queryKey:['bible',edition,book,'chapters'],enabled:!!book,queryFn:({signal})=>items<Chapter>(query({book:book ?? ''}),signal)});
  const spans = useQuery({queryKey:['bible',edition,book,chapter],enabled:!!book && !!chapter,queryFn:({signal})=>items<Span>(query({book:book ?? '',chapter:chapter ?? ''}),signal)});
  const go = (path: string, selected = edition) => void navigate({href:path+'?'+new URLSearchParams({edition:selected})});
  const range = verses ? parseVerseRange(verses) : undefined;
  return <section className="space-y-4">
    <h1 className="jardim-editorial text-3xl">Sagrada Escritura</h1>
    <p className="text-sm text-muted-foreground">Índice experimental. Confira as referências no original.</p>
    <select aria-label="Edição" value={edition} onChange={e=>go(biblePath(),e.target.value)} className="w-full rounded-lg border bg-card p-2">
      {editions.map(e=><option key={e.edition_id} value={e.edition_id}>{e.title} · {e.label}</option>)}
    </select>
    <select aria-label="Livro" value={book ?? ''} onChange={e=>go(biblePath(e.target.value || undefined))} className="w-full rounded-lg border bg-card p-2">
      <option value="">Escolher livro</option>
      {books.data?.map(b=><option key={b.book}>{b.book}</option>)}
    </select>
    {book && <div className="grid grid-cols-6 gap-2">{chapters.data?.map(c=><button type="button" key={c.chapter} aria-pressed={String(c.chapter)===chapter} onClick={()=>go(biblePath(book,c.chapter))} className="rounded-lg border p-2 aria-pressed:bg-primary aria-pressed:text-primary-foreground">{c.chapter}</button>)}</div>}
    {(catalog.isError || books.isError || chapters.isError || spans.isError) && <p role="alert">Não foi possível carregar o índice.</p>}
    {books.isSuccess && !books.data.length && <p>Índice ainda não disponível para esta edição.</p>}
    {spans.data?.map(s=><article key={s.id+':'+s.sequence} className={'rounded-lg border p-3 '+(range && s.verse>=range[0] && s.verse<=range[1]?'border-primary':'')}>
      <button type="button" onClick={()=>go(biblePath(book,Number(chapter),String(s.verse)))} className="font-medium">{s.verse}{s.part}</button>
      <span className="ml-2 text-xs text-muted-foreground">{s.status==='verified'?'Verificado':'Candidato'}</span>
      <a className="ml-2 underline" href={'/faith/scriptorium/original?'+new URLSearchParams({edition})+'#page='+s.source_page} target="_blank" rel="noreferrer">Página {s.source_page}</a>
    </article>)}
  </section>;
}
