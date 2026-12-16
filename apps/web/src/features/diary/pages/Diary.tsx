import { GardenPageHeader } from "@rodkisten/girassol/react";
import { useDiaryCloudSync } from "../hooks/useDiaryCloudSync";
import { DiaryRecoveryAlerts } from "../components/DiaryRecoveryAlerts";
import { recoverDiaryDraft } from "../lib/recover-diary-draft";
import { useDiaryPublication } from "../hooks/useDiaryPublication";
import { useDiaryDraftPersistence } from "../hooks/useDiaryDraftPersistence";
import { inlineMediaIds } from "../../../utils/inline-media";
import { useDiaryMedia } from "../hooks/useDiaryMedia";
import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@rodkisten/girassol/react";
import { combineNotes, newNote, type Note } from "../../../utils/notes";
import { DiaryComposerPanels } from "../components/DiaryComposerPanels";
import { DiaryDraftStatus } from "../components/DiaryDraftStatus";
export function Diary() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const mounted = useRef(false);
  const {
    cloudStatus,
    setCloudStatus,
    publishing,
    cloudAllowed,
    cloudScheduler,
  } = useDiaryCloudSync(mounted);
  const {
    snapshot,
    setSnapshot,
    storageError,
    pending,
    conflict,
    revision,
    conflicted,
    current,
    dirty,
    flushDraft,
    change,
  } = useDiaryDraftPersistence({
    mounted,
    onSaved: (value) => {
      if (cloudAllowed()) cloudScheduler.current.schedule(value);
    },
  });
  const {
    options,
    setOptions,
    results,
    setResults,
    progress,
    processing,
    compressionLock,
    pendingImports,
    importFiles,
    queueImages,
    replaceMedia,
    recompress,
  } = useDiaryMedia({ busy, mounted, current, change, flushDraft, setError });
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    mounted.current = true;
    recoverDiaryDraft({
      cloudAllowed: () => active && cloudAllowed(),
      onRemoteFailure: () => {
        if (active) setCloudStatus("Recuperação remota indisponível");
      },
    })
      .then((value) => {
        if (active) {
          const restored = {
            ...value,
            attachments: value.attachments.map((a) => ({
              ...a,
              id: a.id ?? crypto.randomUUID(),
            })),
            notes: value.notes?.length
              ? value.notes
              : [
                  {
                    ...newNote(),
                    body: value.draft.body,
                    document: value.draft.document,
                  },
                ],
          };
          revision.current = restored.revision;
          current.current = restored;
          setSnapshot(restored);
          const interrupted = restored.attachments.filter(
            (a) => a.optimizing && a.blob.type.startsWith("image/"),
          );
          if (interrupted.length) void queueImages(interrupted);
        }
      })
      .catch(() => {
        if (active) setError("Não foi possível recuperar o rascunho.");
      });
    return () => {
      active = false;
      mounted.current = false;
      cloudScheduler.current.cancel();
    };
  }, []);
  const changeNotes = useCallback(
    (notes: Note[]) => {
      const latest = current.current;
      if (latest)
        change({ ...latest, notes, draft: combineNotes(latest.draft, notes) });
    },
    [change],
  );
  const { exporting, exportRecovery, submit } = useDiaryPublication({
    busy,
    setBusy,
    setError,
    current,
    revision,
    conflicted,
    dirty,
    publishing,
    compressionLock,
    pendingImports,
    flushDraft,
    cancelCloud: () => cloudScheduler.current.cancel(),
    onPublished: () => navigate({ to: "/timeline" }),
  });
  if (!snapshot) return <p role="status">{error || "Recuperando rascunho…"}</p>;
  const { draft } = snapshot;
  return (
    <form
      className="jardim-compose min-w-0 max-w-full space-y-3 pb-24"
      onSubmit={submit}
      onPaste={(e) => {
        const files = Array.from(e.clipboardData.files);
        if (files.length) {
          e.preventDefault();
          void importFiles(files);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        const files = Array.from(e.dataTransfer.files);
        if (files.length) {
          e.preventDefault();
          void importFiles(files);
        }
      }}
    >
      <GardenPageHeader title="Nova memória" category="Escrita e reflexão" description="Um espaço para escrever o que floresce por dentro." />
      <DiaryDraftStatus
        storageError={storageError}
        pending={pending}
        cloudStatus={cloudStatus}
      />
      <DiaryComposerPanels
        snapshot={snapshot}
        busy={busy}
        options={options}
        results={results}
        progress={progress}
        processing={processing}
        onTitleChange={(title) =>
          change({ ...snapshot, draft: { ...draft, title } })
        }
        onNotesChange={changeNotes}
        onFiles={importFiles}
        onReplaceMedia={replaceMedia}
        onTagsChange={(tags) => {
          const latest = current.current;
          if (latest) change({ ...latest, draft: { ...latest.draft, tags } });
        }}
        onOptionsChange={setOptions}
        onClearResults={() => setResults([])}
        onRecompress={recompress}
        onError={setError}
        onRemoveAttachment={(index) => {
          const latest = current.current;
          if (!latest) return;
          const id = latest.attachments[index]?.id;
          if (id && inlineMediaIds(latest.draft.document).has(id)) {
            setError("Remova primeiro os blocos que utilizam este anexo.");
            return;
          }
          change({
            ...latest,
            attachments: latest.attachments.filter(
              (_, itemIndex) => itemIndex !== index,
            ),
          });
        }}
      />
      <DiaryRecoveryAlerts
        storageError={storageError}
        conflict={conflict}
        exporting={exporting}
        processing={processing}
        error={error}
        exportRecovery={exportRecovery}
        retry={() => change(snapshot)}
      />
      <div className="border-t border-border pt-3">
        <Button
          type="submit"
          disabled={busy || processing || conflict}
          className="w-full"
        >
          {busy ? "Salvando…" : "Plantar memória"}
        </Button>
      </div>
    </form>
  );
}
