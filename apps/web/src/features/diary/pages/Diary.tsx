import { useDiaryCloudSync } from '../hooks/useDiaryCloudSync';
import { DiaryRecoveryAlerts } from '../components/DiaryRecoveryAlerts';
import { recoverDiaryDraft } from '../lib/recover-diary-draft';
import { useDiaryPublication } from '../hooks/useDiaryPublication';
import { useKeyboardInset } from '../../../utils/use-keyboard-inset';
import { useDiaryDraftPersistence } from '../hooks/useDiaryDraftPersistence';
import { inlineMediaIds } from '../../../utils/inline-media';
import { useDiaryMedia } from '../hooks/useDiaryMedia';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button } from '@rodkisten/girassol/react';
import { combineNotes, newNote, type Note } from '../../../utils/notes';
import { DiaryComposerPanels } from '../components/DiaryComposerPanels';
import { DiaryDraftStatus } from '../components/DiaryDraftStatus';
export function Diary() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const mounted = useRef(false);
  const { cloudStatus, setCloudStatus, publishing, cloudAllowed, cloudScheduler } =
    useDiaryCloudSync(mounted);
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
  const keyboardInset = useKeyboardInset();
  useEffect(() => {
    let active = true;
    mounted.current = true;
    recoverDiaryDraft({
      cloudAllowed: () => active && cloudAllowed(),
      onRemoteFailure: () => {
        if (active) setCloudStatus('Recuperação remota indisponível');
      },
    })
      .then((value) => {
        if (active) {
          const restored = {
            ...value,
            attachments: value.attachments.map((a) => ({ ...a, id: a.id ?? crypto.randomUUID() })),
            notes: value.notes?.length
              ? value.notes
              : [{ ...newNote(), body: value.draft.body, document: value.draft.document }],
          };
          revision.current = restored.revision;
          current.current = restored;
          setSnapshot(restored);
          const interrupted = restored.attachments.filter(
            (a) => a.optimizing && a.blob.type.startsWith('image/'),
          );
          if (interrupted.length) void queueImages(interrupted);
        }
      })
      .catch(() => {
        if (active) setError('Não foi possível recuperar o rascunho.');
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
      if (latest) change({ ...latest, notes, draft: combineNotes(latest.draft, notes) });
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
    onPublished: () => navigate({ to: '/timeline' }),
  });
  if (!snapshot) return <p role="status">{error || 'Recuperando rascunho…'}</p>;
  const { draft } = snapshot;
  return (
    <form
      className="jardim-compose min-w-0 max-w-full space-y-5 pb-28"
      onSubmit={submit}
      onPaste={(e) => {
        const files = Array.from(e.clipboardData.files);
        if (files.length) {
          e.preventDefault();
          void importFiles(files);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault();
      }}
      onDrop={(e) => {
        const files = Array.from(e.dataTransfer.files);
        if (files.length) {
          e.preventDefault();
          void importFiles(files);
        }
      }}
    >
      <header className="space-y-1 pb-1">
        <p className="jardim-eyebrow text-muted-foreground">Diário pessoal</p>
        <h1 className="jardim-editorial text-3xl sm:text-4xl">Nova memória</h1>
        <p className="text-sm text-muted-foreground">Guarde um fragmento do seu dia.</p>
      </header>
      <DiaryDraftStatus storageError={storageError} pending={pending} cloudStatus={cloudStatus} />
      <DiaryComposerPanels
        snapshot={snapshot}
        busy={busy}
        options={options}
        results={results}
        progress={progress}
        processing={processing}
        onTitleChange={(title) => change({ ...snapshot, draft: { ...draft, title } })}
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
            setError('Remova primeiro os blocos que utilizam este anexo.');
            return;
          }
          change({
            ...latest,
            attachments: latest.attachments.filter((_, itemIndex) => itemIndex !== index),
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
      <div
        style={keyboardInset ? { bottom: keyboardInset + 8 } : undefined}
        className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 rounded-2xl border border-border bg-background/95 p-2 shadow-lg backdrop-blur sm:bottom-3"
      >
        <Button type="submit" disabled={busy || processing || conflict} className="w-full">
          {busy ? 'Salvando…' : 'Plantar memória'}
        </Button>
      </div>
    </form>
  );
}
