import { useState, type ReactNode } from "react";

export function GardenImageEditor({
  value,
  onSave,
  children,
}: {
  value: string;
  onSave: (value: string) => boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState(false);
  return (
    <span className="relative inline-block max-w-full">
      <button
        type="button"
        aria-label="Substituir imagem"
        aria-expanded={open}
        onClick={() => {
          setDraft(value);
          setError(false);
          setOpen(!open);
        }}
      >
        {children}
      </button>
      {open && (
        <span
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              setOpen(false);
            }
          }}
          role="group"
          aria-label="Editar imagem"
          className="absolute left-0 top-full z-20 grid w-64 max-w-[80vw] gap-2 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-lg"
        >
          <input
            aria-label="URL HTTPS da imagem"
            type="url"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setError(false);
            }}
            className="min-w-0 rounded border border-border bg-background p-2 text-sm"
          />
          {error && (
            <span role="alert" className="text-xs text-destructive">
              Informe uma URL HTTPS válida.
            </span>
          )}
          <span className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)}>
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                const next = draft.trim();
                if (
                  !URL.canParse(next) ||
                  new URL(next).protocol !== "https:" ||
                  (next !== value && !onSave(next))
                ) {
                  setError(true);
                  return;
                }
                setOpen(false);
              }}
              className="rounded bg-primary px-3 py-1 text-primary-foreground"
            >
              Salvar
            </button>
          </span>
        </span>
      )}
    </span>
  );
}
