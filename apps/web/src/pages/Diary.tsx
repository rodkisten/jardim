import { createComposerCloudScheduler, syncComposerGeneration } from '../utils/composer-cloud-cycle';
import { autoSyncEnabled } from '../utils/cloud-sync-auto';
import { recoverDiaryDraft } from '../features/diary/lib/recover-diary-draft';
import { useDiaryPublication } from '../features/diary/hooks/useDiaryPublication';
import { useKeyboardInset } from '../utils/use-keyboard-inset';
import { useDiaryDraftPersistence } from '../features/diary/hooks/useDiaryDraftPersistence';
import { inlineMediaIds } from '../utils/inline-media';
import { useDiaryMedia } from '../features/diary/hooks/useDiaryMedia';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button } from '@rodkisten/girassol/react';
import { combineNotes, newNote, type Note } from '../utils/notes';
import { DiaryComposerPanels } from '../features/diary/components/DiaryComposerPanels';
import { DiaryDraftStatus } from '../features/diary/components/DiaryDraftStatus';
export function Diary() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const mounted = useRef(false);
  const [cloudStatus, setCloudStatus] = useState('');
  const publishing = useRef(false);
  const cloudAllowed = () => mounted.current && !publishing.current && autoSyncEnabled() && navigator.onLine;
  const cloudScheduler = useRef(createComposerCloudScheduler(async value => {
    if (!cloudAllowed()) return;
    setCloudStatus('Sincronizando rascunho…');
    const result = await syncComposerGeneration(value, cloudAllowed);
    if (mounted.current) setCloudStatus(result === 'conflict' ? 'Conflito na nuvem; cópia local preservada' : 'Rascunho local preservado');
  }, () => { if (mounted.current) setCloudStatus('Nuvem indisponível; cópia local preservada'); }));
  const { snapshot, setSnapshot, storageError, pending, conflict, revision, conflicted, current, dirty, flushDraft, change } = useDiaryDraftPersistence({
    mounted,
    onSaved: (value) => {
      if (cloudAllowed()) cloudScheduler.current.schedule(value);
    },
  });
  const { options, setOptions, results, setResults, progress, processing, compressionLock, pendingImports, importFiles, queueImages, replaceMedia, recompress } = useDiaryMedia({ busy, mounted, current, change, flushDraft, setError });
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
    }).then((value) => {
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
    busy, setBusy, setError, current, revision, conflicted, dirty, publishing,
    compressionLock, pendingImports, flushDraft,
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
      {storageError && (
        <p role="alert" className="break-words text-sm text-destructive">
          Falha no rascunho: {storageError}
        </p>
      )}
      {conflict && (
        <section className="space-y-2 rounded-xl border border-border bg-card p-3" role="alert">
          <h2 className="font-medium">Rascunho alterado em outra aba</h2>
          <p className="text-sm text-muted-foreground">
            Suas alterações estão nesta aba. Exporte uma cópia com os anexos antes de recarregar. A
            importação automática desse arquivo ainda não está disponível.
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={exporting || processing}
            onClick={() => void exportRecovery()}
          >
            {exporting ? 'Preparando cópia…' : 'Exportar rascunho e anexos'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={exporting || processing}
            onClick={() => {
              if (
                window.confirm(
                  'Confirme que guardou sua cópia. Recarregar descarta as alterações desta aba.',
                )
              )
                window.location.reload();
            }}
          >
            Carregar versão mais recente
          </Button>
        </section>
      )}
      {storageError && !conflict && (
        <Button type="button" variant="outline" onClick={() => change(snapshot)}>
          Tentar salvar rascunho novamente
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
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
