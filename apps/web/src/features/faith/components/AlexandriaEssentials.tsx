import { essentialWorks, readingWishlist } from './alexandria-essential';

export function AlexandriaEssentials({ disabled, onChoose, onCatalog }: {
  disabled: boolean;
  onChoose: (url: string) => void;
  onCatalog: (url: string) => void;
}) {
  return <section className="mt-4 space-y-3">
    <h3 className="font-semibold">Biblioteca essencial</h3>
    <p className="text-xs text-muted-foreground">Fontes para a formação católica. Revise o texto e a autorização antes de importar.</p>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {essentialWorks.map(work => <button type="button" key={work.url} disabled={disabled}
        onClick={() => work.catalog ? onCatalog(work.url) : onChoose(work.url)}
        className="group overflow-hidden rounded-xl border border-border text-left disabled:opacity-50">
        <div className="flex aspect-[3/4] flex-col justify-between border-b border-border bg-gradient-to-br from-zinc-800 via-zinc-950 to-stone-800 p-4 text-stone-100">
          <span className="text-[10px] uppercase tracking-widest text-stone-300">{work.category}</span>
          <div className="border-y border-stone-500/50 py-4 text-center font-serif text-lg leading-tight">{work.title}</div>
          <span className="text-xs text-stone-300">{work.author}</span>
        </div>
        <span className="block p-2 text-xs">{work.catalog ? 'Explorar coleção' : 'Selecionar obra'}</span>
      </button>)}
    </div>
    <details className="rounded-xl border border-border p-3">
      <summary className="cursor-pointer text-sm">Próximas obras · {readingWishlist.length}</summary>
      <ul className="mt-2 space-y-1 text-xs text-muted-foreground">{readingWishlist.map(title => <li key={title}>{title} · fonte/edição a confirmar</li>)}</ul>
    </details>
  </section>;
}
