import { createComposerCloudScheduler, syncComposerGeneration } from '../utils/composer-cloud-cycle';
import { autoSyncEnabled } from '../utils/cloud-sync-auto';
import { reconcilePageSet } from '../utils/cloud-sync-orchestrator';
import { restoreCloudComposer } from '../utils/composer-cloud-restore';
import { exportComposerRecovery } from '../utils/composer-recovery';
import { useKeyboardInset } from '../utils/use-keyboard-inset';
import { TagInput } from '../components/TagInput';
import { measureAsync } from '../utils/editor-performance';
import { EditorPerformancePanel } from '../components/EditorPerformancePanel';
import { SurfacePanels } from '../components/SurfacePanels';
import { inlineMediaIds } from '../utils/inline-media';
import { MediaContext, MediaReplaceContext } from '../components/MediaNode';
import { optimizeImage, type CompressionResult } from '../utils/image-compression';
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
  ComposerConflictError,
  appendAttachments,
  replaceAttachment,
  type ComposerSnapshot,
  type ComposerAttachment,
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
  const revision = useRef<string | undefined>(undefined);
  const conflicted = useRef(false);
  const [conflict, setConflict] = useState(false);
  const [exporting, setExporting] = useState(false);
  const mounted = useRef(false);
  const compressionLock = useRef(false);
  const imageQueue = useRef<Promise<void>>(Promise.resolve());
  const pendingImports = useRef(0);
  const current = useRef<ComposerSnapshot | null>(null),
    queue = useRef<Promise<unknown>>(Promise.resolve());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const [cloudStatus, setCloudStatus] = useState('');
  const publishing = useRef(false);
  const cloudAllowed = () => mounted.current && !publishing.current && autoSyncEnabled() && navigator.onLine;
  const cloudScheduler = useRef(createComposerCloudScheduler(async value => {
    if (!cloudAllowed()) return;
    setCloudStatus('Sincronizando rascunho…');
    const result = await syncComposerGeneration(value, cloudAllowed);
    if (mounted.current) setCloudStatus(result === 'conflict' ? 'Conflito na nuvem; cópia local preservada' : 'Rascunho local preservado');
  }, () => { if (mounted.current) setCloudStatus('Nuvem indisponível; cópia local preservada'); }));
  const navigate = useNavigate();
  const keyboardInset = useKeyboardInset();
  useEffect(() => {
    let active = true;
    mounted.current = true;
    loadComposer()
      .then(async (value) => {
        // Recover a publication committed before the previous tab could clear its draft.
        if (value.revision && await db.publications.get(value.revision)) {
          await clearComposer(undefined,value.revision);
          value = await loadComposer();
        }
        if (active && cloudAllowed() && !value.revision && !value.draft.body && !value.draft.title) {
          try {
            if (await reconcilePageSet('composer_drafts', cloudAllowed)) {
              await restoreCloudComposer(cloudAllowed);
              value = await loadComposer();
            }
          } catch { if (active) setCloudStatus('Recuperação remota indisponível'); }
        }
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
  function flushDraft() {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const value = current.current;
    if (conflicted.current) return Promise.reject(new ComposerConflictError());
    if (!value || !dirty.current) return queue.current;
    dirty.current = false;
    const write = queue.current
      .catch(() => undefined)
      .then(async () => {
        if (conflicted.current) throw new ComposerConflictError();
        try {
          revision.current = await measureAsync('dexie.save', () =>
            saveComposer(value, undefined, revision.current),
          );
        } catch (cause) {
          if (cause instanceof ComposerConflictError) {
            conflicted.current = true;
            setConflict(true);
          }
          throw cause;
        }
      });
    queue.current = write;
    void write
      .then(() => {
        if (current.current === value) {
          setPending(false);
          if (cloudAllowed()) cloudScheduler.current.schedule({...value, revision: revision.current});
          setStorageError('');
          setUpdateBlocker('composer', false);
        }
      })
      .catch((cause) => {
        if (cause instanceof ComposerConflictError) {
          setStorageError(cause.message);
          setPending(false);
          dirty.current = true;
        }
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
    if (!mounted.current) return;
    current.current = value;
    setSnapshot(value);
    dirty.current = true;
    setPending(true);
    setUpdateBlocker('composer', true);
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void flushDraft().catch(() => undefined);
    }, 400);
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
    if (busy || !current.current || !files.length) return;
    if (compressionLock.current) {
      setError('Aguarde a substituição ou recompressão atual.');
      return;
    }
    try {
      const latest = current.current;
      // Reserve stable IDs and insert the original immediately, before optimization.
      const attachments = appendAttachments(latest.attachments, files, mediaTypes, true);
      const added = attachments.filter((a) => !latest.attachments.some((old) => old.id === a.id));
      if (!added.length) return;
      const ids = added.map((a) => a.id!);
      const staged = attachments.map((a) =>
        ids.includes(a.id!) && a.blob.type.startsWith('image/') ? { ...a, optimizing: true } : a,
      );
      change({ ...latest, attachments: staged });
      if (targetNoteId)
        window.dispatchEvent(
          new CustomEvent('jardim:insert-attachments', { detail: { noteId: targetNoteId, ids } }),
        );
      void flushDraft().catch(() => undefined);
      const images = added.filter((a) => a.blob.type.startsWith('image/'));
      if (!images.length) return;
      await queueImages(images);
    } catch (cause) {
      setError(String(cause));
    }
  }
  async function queueImages(images: ComposerAttachment[]) {
    pendingImports.current++;
    setProcessing(true);
    setUpdateBlocker('image-compression', true);
    const task = imageQueue.current
      .catch(() => undefined)
      .then(async () => {
        const batch: CompressionResult[] = [];
        for (const item of images) {
          if (!mounted.current) break;
          if (!current.current?.attachments.some((a) => a.id === item.id)) continue;
          try {
            setProgress('Otimizando ' + item.name);
            const result = await optimizeImage(
              new File([item.blob], item.name, {
                type: item.blob.type,
                lastModified: item.lastModified,
              }),
              options,
            );
            if (!mounted.current) break;
            batch.push(result);
            const now = current.current;
            if (!now) continue;
            const existing = now.attachments.find((a) => a.id === item.id);
            if (!existing || existing.blob !== item.blob) continue;
            const next =
              result.status === 'fallback'
                ? now.attachments
                : replaceAttachment(now.attachments, item.id!, result.file, mediaTypes);
            change({
              ...now,
              attachments: next.map((a) => (a.id === item.id ? { ...a, optimizing: false } : a)),
            });
            if (result.status === 'fallback') setError(result.reason);
          } catch (cause) {
            if (!mounted.current) break;
            const now = current.current;
            if (now)
              change({
                ...now,
                attachments: now.attachments.map((a) =>
                  a.id === item.id ? { ...a, optimizing: false } : a,
                ),
              });
            setError(String(cause));
          }
        }
        if (mounted.current) setResults((old) => [...old, ...batch].slice(-20));
      })
      .finally(() => {
        pendingImports.current--;
        if (!mounted.current) return;
        if (!pendingImports.current) {
          setProcessing(false);
          setProgress('');
          setUpdateBlocker('image-compression', false);
        }
        void flushDraft().catch(() => undefined);
      });
    imageQueue.current = task;
    await task;
  }
  async function replaceMedia(id: string, file: File) {
    if (busy || compressionLock.current || pendingImports.current) {
      setError('Aguarde a otimização atual.');
      return;
    }
    const previous = current.current?.attachments.find((a) => a.id === id);
    if (!previous || !file.type.startsWith('image/') || file.size > 24 * 1024 * 1024) {
      setError('Selecione uma imagem de até 24 MB.');
      return;
    }
    compressionLock.current = true;
    setProcessing(true);
    setUpdateBlocker('image-compression', true);
    try {
      const result = await optimizeImage(file, options);
      if (!mounted.current) return;
      const latest = current.current;
      if (!latest || latest.attachments.find((a) => a.id === id) !== previous) return;
      // Validate the replacement before discarding the previous original.
      const replacement = replaceAttachment(latest.attachments, id, result.file, mediaTypes).map(
        (a) =>
          a.id === id ? { ...a, original: file, originalName: file.name, optimizing: false } : a,
      );
      change({ ...latest, attachments: replacement });
      setResults([result]);
      setError(result.status === 'fallback' ? result.reason : '');
      await flushDraft();
    } catch (cause) {
      setError(String(cause));
    } finally {
      compressionLock.current = false;
      setProcessing(false);
      setUpdateBlocker('image-compression', false);
    }
  }
  async function recompress(id: string) {
    if (compressionLock.current || pendingImports.current || busy) return;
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
      if (!mounted.current) return;
      setResults([result]);
      if (result.status === 'fallback') {
        setError(result.reason);
        return;
      }
      const latest = current.current;
      if (latest?.attachments.some((a) => a.id === id && a === attachment))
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
  async function exportRecovery() {
    const value = current.current;
    if (!value || exporting) return;
    setExporting(true);
    try {
      const blob = await exportComposerRecovery(value);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'jardim-rascunho-' + Date.now() + '.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (cause) {
      setError('Não foi possível exportar: ' + String(cause));
    } finally {
      setExporting(false);
    }
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (conflicted.current) {
      setError('Exporte o rascunho conflitante antes de continuar.');
      return;
    }
    if (hasMarkdownBlockers()) {
      setError('Corrija o Markdown antes de publicar.');
      return;
    }
    if (busy || compressionLock.current || pendingImports.current || !current.current) return;
    publishing.current = true;
    cloudScheduler.current.cancel();
    setBusy(true);
    setUpdateBlocker('composer-submit', true);
    setError('');
    const value = current.current;
    try {
      // A durable revision is required before publishing so interrupted retries share an identity.
      await flushDraft();
      if (!revision.current) revision.current = await saveComposer(value, undefined, revision.current);
      const invalid = value.attachments.find(
        (a) =>
          a.blob.size > 12 * 1024 * 1024 ||
          !mediaTypes.includes(a.blob.type as (typeof mediaTypes)[number]),
      );
      if (invalid) throw Error('Otimize ou substitua o anexo antes de publicar: ' + invalid.name);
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
        value.attachments.map(({ blob, name, id, original, originalName }) => ({
          blob,
          name,
          id,
          original,
          originalName,
        })),
        revision.current,
      );
      await clearComposer(undefined, revision.current);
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
      publishing.current = false;
      setBusy(false);
      setUpdateBlocker('composer-submit', false);
    }
  }
  if (!snapshot) return <p role="status">{error || 'Recuperando rascunho…'}</p>;
  const { draft, attachments } = snapshot;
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
      {import.meta.env.DEV && <EditorPerformancePanel />}
      <fieldset disabled={busy} className="min-w-0 max-w-full space-y-5">
      {cloudStatus && <p role="status" className="text-xs text-muted-foreground">{cloudStatus}</p>}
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
              <MediaReplaceContext.Provider value={replaceMedia}>
                <MediaContext.Provider value={attachments}>
                  <PublicationNotes
                    notes={snapshot.notes ?? []}
                    onChange={changeNotes}
                    onFiles={importFiles}
                  />
                </MediaContext.Provider>
              </MediaReplaceContext.Provider>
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
