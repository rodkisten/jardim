import { useKeyboardInset } from '../utils/use-keyboard-inset';
import { TagInput } from '../components/TagInput';
import { measureAsync } from '../utils/editor-performance';
import { EditorPerformancePanel } from '../components/EditorPerformancePanel';
import { SurfacePanels } from '../components/SurfacePanels';
import { inlineMediaIds } from '../utils/inline-media';
import { MediaContext } from '../components/MediaNode';
import { prepareImages, optimizeImage, type CompressionResult } from '../utils/image-compression';
import { defaultImageOptions } from '../utils/image-options';
import { CompressionPanel } from '../components/CompressionPanel';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button, Input } from '@rodkisten/girassol/react';
import { PublicationNotes } from '../components/PublicationNotes';
import { combineNotes, newNote, type Note } from '../utils/notes';
import { db } from '../utils/db';
import { DRAFT_KEY } from '../utils/draft';
import {
  loadComposer,
  saveComposer,
  clearComposer,
  appendAttachments,
  replaceAttachment,
  type ComposerSnapshot,
} from '../utils/composer-store';
import { setUpdateBlocker, hasMarkdownBlockers } from '../utils/update-guard';
import { Memory, mediaTypes } from '@rodkisten/jardim-contracts';
import { ComposerMedia } from '../components/ComposerMedia';
export function Diary() {
  const [options, setOptions] = useState(defaultImageOptions),
    [results, setResults] = useState<CompressionResult[]>([]),
    [progress, setProgress] = useState(''),
    [processing, setProcessing] = useState(false);
  const [snapshot, setSnapshot] = useState<ComposerSnapshot | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [storageError, setStorageError] = useState(''),
    [pending, setPending] = useState(false);
  const compressionLock = useRef(false);
  const current = useRef<ComposerSnapshot | null>(null),
    queue = useRef<Promise<unknown>>(Promise.resolve());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const navigate = useNavigate();
  const keyboardInset = useKeyboardInset();
  useEffect(() => {
    let active = true;
    loadComposer()
      .then((value) => {
        if (active) {
          const restored = {
            ...value,
            attachments: value.attachments.map((a) => ({ ...a, id: a.id ?? crypto.randomUUID() })),
            notes: value.notes?.length
              ? value.notes
              : [{ ...newNote(), body: value.draft.body, document: value.draft.document }],
          };
          current.current = restored;
          setSnapshot(restored);
        }
      })
      .catch(() => {
        if (active) setError('Não foi possível recuperar o rascunho.');
      });
    return () => {
      active = false;
    };
  }, []);
  function flushDraft() {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const value = current.current;
    if (!value || !dirty.current) return queue.current;
    dirty.current = false;
    const write = queue.current
      .catch(() => undefined)
      .then(() => measureAsync('dexie.save', () => saveComposer(value)));
    queue.current = write;
    void write
      .then(() => {
        if (current.current === value) {
          setPending(false);
          setStorageError('');
          setUpdateBlocker('composer', false);
        }
      })
      .catch((cause) => {
        if (current.current === value) {
          setPending(false);
          dirty.current = true;
          setStorageError(
            cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause),
          );
        }
      });
    return write;
  }
  const change = useCallback((value: ComposerSnapshot) => {
    current.current = value;
    setSnapshot(value);
    dirty.current = true;
    setPending(true);
    setUpdateBlocker('composer', true);
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void flushDraft().catch(() => undefined);
    }, 900);
  }, []);
  const changeNotes = useCallback(
    (notes: Note[]) => {
      const latest = current.current;
      if (latest) change({ ...latest, notes, draft: combineNotes(latest.draft, notes) });
    },
    [change],
  );
  useEffect(() => {
    const flush = () => {
      void flushDraft().catch(() => undefined);
    };
    const visibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);
  async function importFiles(files: File[], targetNoteId?: string) {
    if (compressionLock.current || busy) return;
    compressionLock.current = true;
    setProcessing(true);
    setUpdateBlocker('image-compression', true);
    try {
      const optimized = await prepareImages(files, options, (done, total) =>
        setProgress('Processando ' + done + ' de ' + total),
      );
      setResults(optimized);
      const failures = optimized.filter((r) => r.status === 'fallback');
      const latest = current.current;
      if (latest) {
        const attachments = appendAttachments(
          latest.attachments,
          optimized.map((r) => r.file),
          mediaTypes,
        ).map((a) => {
          if (latest.attachments.some((old) => old.id === a.id)) return a;
          const result = optimized.find(
            (r) =>
              r.file.name === a.name &&
              r.file.size === a.blob.size &&
              r.file.lastModified === a.lastModified,
          );
          return result && result.original.size <= 24 * 1024 * 1024
            ? { ...a, original: result.original, originalName: result.original.name }
            : a;
        });
        change({ ...latest, attachments });
        if (targetNoteId) {
          const insertedIds = attachments
            .filter((item) => item.id && !latest.attachments.some((old) => old.id === item.id))
            .map((item) => item.id!);
          if (insertedIds.length) {
            window.dispatchEvent(
              new CustomEvent('jardim:insert-attachments', {
                detail: { noteId: targetNoteId, ids: insertedIds },
              }),
            );
          }
        }
      }
      setError(
        failures.length ? failures.map((r) => r.original.name + ': ' + r.reason).join('; ') : '',
      );
    } catch (err) {
      setError(String(err));
    } finally {
      compressionLock.current = false;
      setProgress('');
      setProcessing(false);
      setUpdateBlocker('image-compression', false);
    }
  }
  async function recompress(id: string) {
    if (compressionLock.current || busy) return;
    const attachment = current.current?.attachments.find((a) => a.id === id);
    if (!attachment) return;
    compressionLock.current = true;
    setProcessing(true);
    setUpdateBlocker('image-compression', true);
    setProgress('Recomprimindo…');
    try {
      const source = new File(
        [attachment.original ?? attachment.blob],
        attachment.originalName ?? attachment.name,
        {
          type: (attachment.original ?? attachment.blob).type,
          lastModified: attachment.lastModified,
        },
      );
      const result = await optimizeImage(source, options);
      setResults([result]);
      if (result.status === 'fallback') {
        setError(result.reason);
        return;
      }
      const latest = current.current;
      if (latest?.attachments.some((a) => a.id === id))
        change({
          ...latest,
          attachments: replaceAttachment(latest.attachments, id, result.file, mediaTypes),
        });
      setError('');
    } catch (e) {
      setError(String(e));
    } finally {
      compressionLock.current = false;
      setProcessing(false);
      setProgress('');
      setUpdateBlocker('image-compression', false);
    }
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (hasMarkdownBlockers()) {
      setError('Corrija o Markdown antes de publicar.');
      return;
    }
    if (busy || compressionLock.current || !current.current) return;
    setBusy(true);
    setUpdateBlocker('composer-submit', true);
    setError('');
    const value = current.current;
    try {
      try {
        await flushDraft();
      } catch {
        // Publishing uses the in-memory snapshot; a failed draft write must not prevent recovery.
      }
      const draft = value.notes ? combineNotes(value.draft, value.notes) : value.draft;
      const ids = inlineMediaIds(draft.document);
      if ([...ids].some((id) => !value.attachments.some((a) => a.id === id)))
        throw Error('Existe um bloco com anexo indisponível.');
      const input = {
        title: draft.title,
        body: draft.body || (value.attachments.length ? 'Memória multimídia' : ''),
        tags: [
          ...new Set(
            draft.tags
              .split(',')
              .map((tag) => tag.trim())
              .filter(Boolean),
          ),
        ],
        richDocument: draft.document ?? undefined,
      };
      Memory.parse({ ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
      await db.plant(
        input,
        value.attachments.map(({ blob, name, id }) => ({ blob, name, id })),
      );
      await clearComposer();
      dirty.current = false;
      current.current = null;
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* Legacy draft cleanup is best effort. */
      }
      setUpdateBlocker('composer', false);
      await navigate({ to: '/timeline' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {
      setBusy(false);
      setUpdateBlocker('composer-submit', false);
    }
  }
  if (!snapshot) return <p role="status">{error || 'Recuperando rascunho…'}</p>;
  const { draft, attachments } = snapshot;
  return (
    <form
      className="min-w-0 max-w-full space-y-4 pb-24"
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
      <header className="space-y-1">
        <p className="jardim-eyebrow text-muted-foreground">Diário pessoal</p>
        <h1 className="jardim-editorial text-4xl">Nova memória</h1>
        <p className="text-sm text-muted-foreground">Guarde um fragmento do seu dia.</p>
      </header>
      <p
        role="status"
        className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs text-muted-foreground"
      >
        <span
          aria-hidden="true"
          className={`size-2 rounded-full ${storageError ? 'bg-destructive' : pending ? 'bg-muted-foreground' : 'bg-primary'}`}
        />
        {storageError
          ? 'Rascunho não persistido'
          : pending
            ? 'Alterações pendentes de salvamento…'
            : 'Rascunho disponível offline'}
      </p>
      <EditorPerformancePanel />
      <fieldset disabled={busy} className="min-w-0 max-w-full space-y-4">
        <SurfacePanels
          surface="diary"
          labels={{
            title: 'Título',
            notes: 'Editor de notas',
            tags: 'Tags',
            previews: 'Links',
            compression: 'Compressão',
            attachments: 'Anexos',
          }}
          panels={{
            title: (
              <label className="block space-y-1 text-sm">
                Título
                <Input
                  required
                  className="text-base"
                  placeholder="Dê um nome a este momento"
                  maxLength={160}
                  value={draft.title}
                  onChange={(e) =>
                    change({ ...snapshot, draft: { ...draft, title: e.target.value } })
                  }
                />
              </label>
            ),
            notes: (
              <MediaContext.Provider value={attachments}>
                <PublicationNotes
                  notes={snapshot.notes ?? []}
                  onChange={changeNotes}
                  onFiles={importFiles}
                />
              </MediaContext.Provider>
            ),
            tags: (
              <TagInput
                value={draft.tags}
                onChange={(tags) => {
                  const latest = current.current;
                  if (latest) change({ ...latest, draft: { ...latest.draft, tags } });
                }}
              />
            ),
            previews: null,
            compression: (
              <div>
                <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                  Cole ou arraste arquivos para adicionar à publicação.
                </p>
                <CompressionPanel
                  options={options}
                  onChange={setOptions}
                  results={results}
                  progress={progress}
                  onClear={() => setResults([])}
                  attachments={attachments}
                  processing={processing}
                  onRecompress={recompress}
                />
              </div>
            ),
            attachments: (
              <ComposerMedia
                attachments={attachments}
                onError={setError}
                onFiles={importFiles}
                onRemove={(i) => {
                  const latest = current.current;
                  if (latest) {
                    const id = latest.attachments[i]?.id;
                    if (id && inlineMediaIds(latest.draft.document).has(id)) {
                      setError('Remova primeiro os blocos que utilizam este anexo.');
                      return;
                    }
                    change({
                      ...latest,
                      attachments: latest.attachments.filter((_, j) => j !== i),
                    });
                  }
                }}
              />
            ),
          }}
        />
      </fieldset>
      {storageError && (
        <p role="alert" className="break-words text-sm text-destructive">
          Falha no rascunho: {storageError}
        </p>
      )}
      {storageError && (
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
        className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 rounded-xl border border-border bg-background/95 p-2 shadow-lg backdrop-blur sm:bottom-3"
      >
        <Button type="submit" disabled={busy || processing} className="w-full">
          {busy ? 'Salvando…' : 'Plantar memória'}
        </Button>
      </div>
    </form>
  );
}
