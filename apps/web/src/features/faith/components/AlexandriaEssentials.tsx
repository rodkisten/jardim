import { AlexandriaCover } from "./AlexandriaCover";
import { essentialWorks, readingWishlist } from "./alexandria-essential";

export function AlexandriaEssentials({
  disabled,
  onChoose,
  onCatalog,
}: {
  disabled: boolean;
  onChoose: (url: string) => void;
  onCatalog: (url: string) => void;
}) {
  return (
    <section className="mt-4 space-y-3">
      <h3 className="font-semibold">Biblioteca essencial</h3>
      <p className="text-xs text-muted-foreground">
        Fontes para a formação católica. Revise o texto e a autorização antes de
        importar.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {essentialWorks.map((work) => (
          <button
            type="button"
            key={work.url}
            disabled={disabled}
            onClick={() =>
              work.catalog ? onCatalog(work.url) : onChoose(work.url)
            }
            className="group overflow-hidden rounded-xl border border-border text-left disabled:opacity-50"
          >
            <AlexandriaCover work={work} />
            <span className="block p-2 text-xs">
              {work.catalog ? "Explorar coleção" : "Selecionar obra"}
            </span>
          </button>
        ))}
      </div>
      <details className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer text-sm">
          Próximas obras · {readingWishlist.length}
        </summary>
        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
          {readingWishlist.map((title) => (
            <li key={title}>{title} · fonte/edição a confirmar</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
