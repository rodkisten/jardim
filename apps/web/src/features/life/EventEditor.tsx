import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Dialog } from "radix-ui";
import { ArrowLeft, Check, CalendarDays, UsersRound } from "lucide-react";
import { Button, Input } from "@rodkisten/girassol/react";
import { MediaContext } from "../media/components/MediaNode";
import { PrivateMediaContext } from "../media/lib/media-context";
import { importAssets } from "./asset-storage";
import { DiaryEditor } from "../diary/components/DiaryEditor";
import type { Draft } from "../../utils/draft";
import { lifeDB, saveEntry, type LifeEntry } from "./store";
import { ContextPicker } from "./ContextPicker";
import { AssistedOrganization } from "./AssistedOrganization";
import { temporalSchema } from "./temporal";
import { ContextDate } from "./ContextDate";
import { memoryDate } from "./life-timeline";

export function EventEditor({ entry, onClose }: {
  entry: LifeEntry;
  onClose: (saved?: boolean) => void;
}) {
  const [readAttempt, setReadAttempt] = useState(0);
  const attachments = useLiveQuery(async () => {
    try {
      const assets = await lifeDB().assets.where("entryId").equals(entry.id).toArray();
      return { ok: true as const, items: assets.map((asset) => ({
        id: asset.id, blob: asset.blob, name: asset.name, lastModified: asset.modifiedAt,
        original: asset.original, originalName: asset.originalName,
      })) };
    } catch { return { ok: false as const }; }
  }, [entry.id, readAttempt]);
  const [lastAttachments, setLastAttachments] = useState<Extract<NonNullable<typeof attachments>, { ok: true }>["items"]>();
  useEffect(() => { if (attachments?.ok) setLastAttachments(attachments.items); }, [attachments]);
  const [title, setTitle] = useState(entry.title);
  const snapshot = useRef<() => Pick<Draft, "body" | "document">>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [contextIds, setContextIds] = useState(entry.contextIds ?? []);
  const [date, setDate] = useState(entry.temporal);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const importing = useRef(0);
  const [pending, setPending] = useState(0);
  const blocked = busy || pending > 0;

  async function submit() {
    if (saving.current || importing.current || !attachments?.ok) return;
    if (!title.trim() || !temporalSchema.safeParse(date).success) {
      setError("Revise o título e a data.");
      return;
    }
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const content = snapshot.current?.();
      if (!content) throw new Error("Editor indisponível.");
      await saveEntry({ ...entry, title, narrative: content.body, document: content.document,
        contextIds, kind: "event", temporal: date, updatedAt: Date.now() }, entry);
      onClose(true);
    } catch {
      setError("Não foi possível salvar. Seu texto continua aberto; revise conflitos ou armazenamento.");
    } finally { saving.current = false; setBusy(false); }
  }

  function cancel() {
    if (saving.current || importing.current) {
      setError("Aguarde o término da operação antes de sair.");
      return;
    }
    if (window.confirm("Voltar sem salvar as alterações de texto e data? Mídias já guardadas serão mantidas.")) onClose(false);
  }

  async function attach(files: File[]) {
    if (!files.length || saving.current) return;
    importing.current++;
    setPending(importing.current);
    try {
      const ids = await importAssets(entry.id, files);
      window.dispatchEvent(new CustomEvent("jardim:insert-attachments", { detail: { noteId: entry.id, ids } }));
    } catch { setError("Não foi possível guardar os anexos."); }
    finally { importing.current--; setPending(importing.current); }
  }

  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-background" />
        <Dialog.Content data-ph-no-capture
          onEscapeKeyDown={(event) => { event.preventDefault(); cancel(); }}
          onPointerDownOutside={(event) => event.preventDefault()}
          onOpenAutoFocus={(event) => { event.preventDefault(); heading.current?.focus(); }}
          className="fixed inset-0 z-[61] flex h-dvh w-full min-w-0 flex-col overflow-hidden bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-foreground outline-none">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/60 px-3 py-2">
            <Button variant="ghost" className="min-h-11" onClick={cancel} disabled={blocked}><ArrowLeft className="size-4" /> Voltar</Button>
            <Dialog.Title ref={heading} tabIndex={-1} className="min-w-0 truncate text-sm font-medium outline-none">Organizar lembrança</Dialog.Title>
            <Button className="min-h-11 shrink-0" disabled={blocked || !attachments?.ok} onClick={() => void submit()}><Check className="size-4" /> {busy ? "Salvando…" : "Salvar"}</Button>
          </div>
          <Dialog.Description className="sr-only">Editor privado, com título, narrativa, data e contextos. As alterações são salvas explicitamente.</Dialog.Description>
          {(error || pending > 0) && <p role="status" className="shrink-0 border-b border-border/60 px-4 py-2 text-sm text-muted-foreground">{error || "Guardando anexos…"}</p>}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="mx-auto min-w-0 max-w-2xl space-y-4 px-4 pb-8 pt-4">
              <label className="block space-y-1">
                <span className="sr-only">Título</span>
                <Input className="min-h-12 border-0 bg-transparent px-0 font-serif text-2xl tracking-tight shadow-none" placeholder="Título da lembrança" value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                <details className="min-w-0 rounded-xl border border-border/70 p-2">
                  <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"><CalendarDays className="size-4 shrink-0 text-primary" /><span className="truncate">{memoryDate(date)}</span></summary>
                  <ContextDate value={date} onChange={setDate} />
                </details>
                <details className="min-w-0 rounded-xl border border-border/70 p-2">
                  <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"><UsersRound className="size-4 shrink-0 text-primary" /> Contextos · {contextIds.length}</summary>
                  <ContextPicker selected={contextIds} onChange={setContextIds} />
                </details>
              </div>
              <AssistedOrganization entry={entry} selected={contextIds} onChange={setContextIds} disabled={blocked} />
              <details className="rounded-xl border border-border/70 p-3">
                <summary className="cursor-pointer text-sm font-medium">Recordação original</summary>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{entry.original}</p>
              </details>
              {!attachments && <p role="status" className="text-sm text-muted-foreground">Abrindo anexos…</p>}
              {attachments?.ok === false && <div role="alert" className="space-y-2 text-sm"><p>Não foi possível ler os anexos. Sua lembrança não foi alterada.</p><Button variant="outline" onClick={() => setReadAttempt((value) => value + 1)}>Tentar novamente</Button></div>}
              {lastAttachments && <section aria-label="História" className="min-w-0">
                <PrivateMediaContext.Provider value={true}>
                  <MediaContext.Provider value={lastAttachments}>
                    <DiaryEditor containedImmersive
                      draft={{ title: entry.title, body: entry.narrative || (entry.kind === "seed" ? entry.original : ""), tags: "", document: entry.document ?? null }}
                      onChange={() => undefined} noteId={entry.id} onFiles={(files) => void attach(files)} snapshotRef={snapshot} />
                  </MediaContext.Provider>
                </PrivateMediaContext.Provider>
              </section>}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
