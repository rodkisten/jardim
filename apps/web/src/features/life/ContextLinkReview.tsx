import { useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { Button } from "@rodkisten/girassol/react";
import { X } from "lucide-react";
import { memoryTitle } from "./life-timeline";
import { saveReviewedContextLink } from "./life-link-review";
import type { ContextLinkReviewSnapshot } from "./life-investigation";

export function ContextLinkReview({ review, onClose, onSaved }: {
  review: ContextLinkReviewSnapshot;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const saving = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const adding = review.action === "add";

  async function confirm() {
    if (saving.current || failed) return;
    saving.current = true;
    setBusy(true);
    try {
      await saveReviewedContextLink(review);
      onSaved();
    } catch {
      // Never replace the reviewed snapshot with a newer version silently.
      setFailed(true);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function close() {
    if (!saving.current) onClose();
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) close(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/65" />
        <Dialog.Content data-ph-no-capture
          onOpenAutoFocus={(event) => { event.preventDefault(); heading.current?.focus(); }}
          onPointerDownOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => { event.preventDefault(); close(); }}
          className="fixed inset-x-0 bottom-0 z-[81] mx-auto flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-border bg-background text-foreground outline-none sm:bottom-4 sm:rounded-3xl">
          <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2">
            <Dialog.Title ref={heading} tabIndex={-1} className="font-serif text-xl outline-none">Revisar vínculo</Dialog.Title>
            <Button type="button" variant="ghost" size="icon" className="size-11" disabled={busy} aria-label="Fechar revisão" onClick={close}><X aria-hidden="true" className="size-5" /></Button>
          </header>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
            <Dialog.Description className="text-sm text-muted-foreground">
              {adding ? "Adicionar um contexto existente à lembrança B." : "Retirar este contexto apenas da lembrança B."}
              {" "}A lembrança A, as narrativas, datas e mídias não serão alteradas.
            </Dialog.Description>
            <dl className="space-y-3">
              <div className="rounded-xl border border-border/70 p-3"><dt className="text-xs text-muted-foreground">A · origem</dt><dd className="line-clamp-3 break-words font-medium">{memoryTitle(review.source)}</dd></div>
              <div className="rounded-xl border border-primary/40 p-3"><dt className="text-xs text-muted-foreground">B · lembrança que será alterada</dt><dd className="line-clamp-3 break-words font-medium">{memoryTitle(review.target)}</dd></div>
              <div className="rounded-xl bg-muted/60 p-3"><dt className="text-xs text-muted-foreground">Contexto {adding ? "a adicionar" : "a retirar"}</dt><dd className="break-words font-medium">{review.context.name}</dd></div>
            </dl>
            <p className="text-xs text-muted-foreground">Isso altera somente a associação de contexto. Não confirma que os acontecimentos ocorreram juntos.</p>
            {failed && <p role="alert" className="rounded-xl border border-border p-3 text-sm">Não foi possível salvar. Os registros podem ter mudado ou o armazenamento estar indisponível. Feche e revise novamente; nenhuma alteração parcial é intencional.</p>}
          </div>
          <footer className="grid shrink-0 gap-2 border-t border-border bg-background px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button type="button" className="min-h-12" disabled={busy || failed} onClick={() => void confirm()}>{busy ? "Guardando…" : adding ? "Confirmar adição" : "Confirmar retirada"}</Button>
            <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={close}>Cancelar</Button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
