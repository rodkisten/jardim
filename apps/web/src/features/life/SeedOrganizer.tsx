import { useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { Button, Input } from "@rodkisten/girassol/react";
import { X } from "lucide-react";
import { ContextDate } from "./ContextDate";
import { ContextPicker } from "./ContextPicker";
import { AssistedOrganization } from "./AssistedOrganization";
import { temporalSchema } from "./temporal";
import { saveEntry, type LifeEntry } from "./store";

export function SeedOrganizer({ entry, onClose }: {
  entry: LifeEntry;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(entry.title);
  const [date, setDate] = useState(entry.temporal);
  const [contextIds, setContextIds] = useState(entry.contextIds ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saving = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const valid = temporalSchema.safeParse(date).success;

  async function save(publish: boolean) {
    if (saving.current || !valid || (publish && !title.trim())) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      // No narrative or attachment rewriting: CAS against the original seed.
      await saveEntry({
        ...entry,
        title: title.trim(),
        temporal: date,
        contextIds,
        kind: publish ? "event" : "seed",
        updatedAt: Date.now(),
      }, entry);
      onClose();
    } catch {
      setError("Não foi possível guardar. Revise o armazenamento ou possíveis conflitos; suas alterações continuam aqui.");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function cancel() {
    if (saving.current) return;
    const changed = title !== entry.title ||
      JSON.stringify(date) !== JSON.stringify(entry.temporal) ||
      JSON.stringify(contextIds) !== JSON.stringify(entry.contextIds ?? []);
    if (!changed || window.confirm("Sair sem guardar estas alterações?")) onClose();
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) cancel(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/60" />
        <Dialog.Content data-ph-no-capture
          onOpenAutoFocus={(event) => { event.preventDefault(); heading.current?.focus(); }}
          onPointerDownOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => { event.preventDefault(); cancel(); }}
          className="fixed inset-x-0 bottom-0 z-[81] mx-auto flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-border bg-background text-foreground outline-none sm:bottom-4 sm:rounded-3xl">
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2">
            <Dialog.Title ref={heading} tabIndex={-1} className="font-serif text-xl outline-none">Organizar semente</Dialog.Title>
            <Button variant="ghost" size="icon" className="size-11" aria-label="Fechar" disabled={busy} onClick={cancel}><X className="size-5" /></Button>
          </header>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
            <Dialog.Description className="line-clamp-4 whitespace-pre-wrap break-words text-sm text-muted-foreground">{entry.original}</Dialog.Description>
            <label className="block space-y-1 text-sm">
              <span>Título (necessário para mover à timeline)</span>
              <Input value={title} maxLength={200} disabled={busy} onChange={(event) => setTitle(event.target.value)} className="min-h-12 text-base" placeholder="Título da lembrança" />
            </label>
            <fieldset disabled={busy} className="min-w-0 space-y-3">
              <ContextDate value={date} onChange={setDate} />
              <details className="rounded-xl border border-border p-3">
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">Contextos · {contextIds.length}</summary>
                <ContextPicker selected={contextIds} onChange={setContextIds} />
              </details>
              <AssistedOrganization entry={entry} selected={contextIds} onChange={setContextIds} disabled={busy} />
            </fieldset>
            {!valid && <p role="status" className="text-sm text-muted-foreground">Revise a data ou escolha “Não lembro a data”.</p>}
            {error && <p role="alert" className="text-sm text-muted-foreground">{error}</p>}
          </div>
          <footer className="grid shrink-0 gap-2 border-t border-border bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button className="min-h-12" disabled={busy || !valid || !title.trim()} onClick={() => void save(true)}>{busy ? "Guardando…" : "Mover para timeline"}</Button>
            <Button variant="outline" className="min-h-11" disabled={busy || !valid} onClick={() => void save(false)}>Guardar como semente</Button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
