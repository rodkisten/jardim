import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { MediaContext } from "../media/components/MediaNode";
import { PrivateMediaContext } from "../media/lib/media-context";
import { importAssets } from "./asset-storage";
import { DiaryEditor } from "../diary/components/DiaryEditor";
import { type Draft } from "../../utils/draft";
import { Button, Input } from "@rodkisten/girassol/react";
import { lifeDB, saveEntry, type LifeEntry } from "./store";
import { ContextPicker } from "./ContextPicker";
import { temporalSchema } from "./temporal";
import { ContextDate } from "./ContextDate";
import { ArrowLeft } from "lucide-react";

export function EventEditor({
  entry,
  onClose,
}: {
  entry: LifeEntry;
  onClose: (saved?: boolean) => void;
}) {
  const attachments = useLiveQuery(async () => {
    const assets = await lifeDB()
      .assets.where("entryId")
      .equals(entry.id)
      .toArray();
    return assets.map((asset) => ({
      id: asset.id,
      blob: asset.blob,
      name: asset.name,
      lastModified: asset.modifiedAt,
      original: asset.original,
      originalName: asset.originalName,
    }));
  }, [entry.id]);
  const [title, setTitle] = useState(entry.title);
  const snapshot = useRef<() => Pick<Draft, "body" | "document">>(null);
  const [contextIds, setContextIds] = useState(entry.contextIds ?? []);
  const [date, setDate] = useState(entry.temporal);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!title.trim() || !temporalSchema.safeParse(date).success) {
      setError("Revise o título e a data.");
      return;
    }
    setBusy(true);
    try {
      const content = snapshot.current?.();
      if (!content) throw new Error("Editor indisponível.");
      await saveEntry(
        {
          ...entry,
          title,
          narrative: content.body,
          document: content.document,
          contextIds,
          kind: "event",
          temporal: date,
          updatedAt: Date.now(),
        },
        entry,
      );
      onClose(true);
    } catch {
      setError("Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    if (window.confirm("Voltar sem salvar as alterações de texto e data? Mídias já guardadas serão mantidas.")) onClose(false);
  }

  return (
    <section className="min-w-0 space-y-5">
      <Button variant="ghost" className="min-h-11 -ml-2" onClick={cancel} disabled={busy}><ArrowLeft className="size-4" /> Voltar</Button>
      <header className="space-y-2">
        <h1 className="font-serif text-3xl tracking-tight">Organizar lembrança</h1>
        <p className="text-sm text-muted-foreground">Dê um título, situe a lembrança no tempo e acrescente os detalhes.</p>
      </header>
      <label className="block space-y-1 text-sm font-medium">
        Título
        <Input
          className="min-h-12 text-base"
          placeholder="Como você chamaria esse momento?"
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <details className="rounded-xl border border-border/70 bg-card p-3">
        <summary className="cursor-pointer text-sm font-medium">Recordação original</summary>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{entry.original}</p>
      </details>
      <section aria-label="História" className="space-y-2">
        <h3 className="text-sm font-medium">História</h3>
        <PrivateMediaContext.Provider value={true}>
          <MediaContext.Provider value={attachments ?? []}>
            <DiaryEditor
              draft={{
                title: entry.title,
                body: entry.narrative || (entry.kind === "seed" ? entry.original : ""),
                tags: "",
                document: entry.document ?? null,
              }}
              onChange={() => undefined}
              noteId={entry.id}
              onFiles={(files) => {
                void importAssets(entry.id, files)
                  .then((ids) => {
                    window.dispatchEvent(
                      new CustomEvent("jardim:insert-attachments", {
                        detail: { noteId: entry.id, ids },
                      }),
                    );
                  })
                  .catch(() => setError("Não foi possível guardar os anexos."));
              }}
              snapshotRef={snapshot}
            />
          </MediaContext.Provider>
        </PrivateMediaContext.Provider>
      </section>
      <ContextDate value={date} onChange={setDate} />
      <div className="rounded-xl border border-border/70 p-3"><ContextPicker selected={contextIds} onChange={setContextIds} /></div>
      <p role="alert" className="text-sm">
        {error}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" className="min-h-12" disabled={busy} onClick={() => void submit()}>
          Salvar evento
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          className="min-h-12"
          onClick={cancel}
        >
          Cancelar
        </Button>
      </div>
    </section>
  );
}
