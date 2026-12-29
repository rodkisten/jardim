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
import { precisionSchema, temporalSchema, type LifeTemporal } from "./temporal";

const emptyDate: LifeTemporal = {
  precision: "unknown",
  value: "",
  end: "",
  approximate: false,
};

export function EventEditor({
  entry,
  onClose,
}: {
  entry: LifeEntry;
  onClose: () => void;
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
      onClose();
    } catch {
      setError("Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-border p-4">
      <h2 className="font-semibold">Organizar lembrança</h2>
      <label className="block space-y-1">
        Título
        <Input
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
        {entry.original}
      </p>
      <section aria-label="História" className="space-y-2">
        <h3 className="text-sm font-medium">História</h3>
        <PrivateMediaContext.Provider value={true}>
          <MediaContext.Provider value={attachments ?? []}>
            <DiaryEditor
              draft={{
                title: entry.title,
                body: entry.narrative,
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
      <label className="block space-y-1">
        Precisão
        <select
          className="block w-full rounded-md border border-border bg-background p-3 text-base"
          value={date.precision}
          onChange={(event) =>
            setDate({
              ...emptyDate,
              precision: precisionSchema.parse(event.target.value),
            })
          }
        >
          <option value="unknown">Sem data</option>
          <option value="day">Dia</option>
          <option value="month">Mês</option>
          <option value="year">Ano</option>
          <option value="range">Intervalo</option>
        </select>
      </label>
      {date.precision !== "unknown" && (
        <label className="block space-y-1">
          Data (AAAA, AAAA-MM ou AAAA-MM-DD)
          <Input
            value={date.value}
            maxLength={10}
            onChange={(event) =>
              setDate({ ...date, value: event.target.value })
            }
          />
        </label>
      )}
      {date.precision === "range" && (
        <label className="block space-y-1">
          Fim (AAAA-MM-DD)
          <Input
            value={date.end}
            maxLength={10}
            onChange={(event) => setDate({ ...date, end: event.target.value })}
          />
        </label>
      )}
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={date.approximate}
          onChange={(event) =>
            setDate({ ...date, approximate: event.target.checked })
          }
        />
        Aproximada
      </label>
      <ContextPicker selected={contextIds} onChange={setContextIds} />
      <p role="alert" className="text-sm">
        {error}
      </p>
      <div className="flex gap-2">
        <Button type="button" disabled={busy} onClick={() => void submit()}>
          Salvar evento
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onClose}
        >
          Cancelar
        </Button>
      </div>
    </section>
  );
}
