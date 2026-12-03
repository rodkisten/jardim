import { useEffect, useState } from 'react';
import { useKeyboardInset } from '../../../utils/use-keyboard-inset';
import { TagInput } from '../../../components/TagInput';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Button, Input } from '@rodkisten/girassol/react';
import type { Memory } from '@rodkisten/jardim-contracts';
import { DiaryEditor } from '../../diary/components/DiaryEditor';
import { db } from '../../../utils/db';
import { attachmentIds } from '../../../utils/attachments';
import type { Draft } from '../../../utils/draft';
export function MemoryActions({
  memory,
  children,
}: {
  memory: Memory;
  children?: import('react').ReactNode;
}) {
  const [draft, setDraft] = useState<Draft | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const navigate = useNavigate({ from: '/memories/$id' });
  const { mode = 'idle' } = useSearch({ from: '/memories/$id' });
  const setMode = (value: 'idle' | 'edit' | 'delete') =>
    void navigate({ search: (old) => ({ ...old, mode: value === 'idle' ? undefined : value }) });
  const keyboardInset = useKeyboardInset(mode === 'edit');
  useEffect(() => {
    if (mode !== 'edit') {
      setDraft(null);
      return;
    }
    setDraft({
      title: memory.title,
      body: memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, '').trim(),
      tags: memory.tags.join(', '),
      document: memory.richDocument ?? null,
    });
  }, [mode, memory.id]);
  function edit() {
    setMode('edit');
  }
  async function apply() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'delete') {
        await db.change(memory.id, null);
        await navigate({ to: '/timeline' });
      } else if (draft) {
        await db.change(memory.id, {
          title: draft.title,
          body: [draft.body, ...attachmentIds(memory.body).map((id) => '[anexo:' + id + ']')].join(
            '\n\n',
          ),
          tags: [
            ...new Set(
              draft.tags
                .split(',')
                .map((tag) => tag.trim())
                .filter(Boolean),
            ),
          ],
          richDocument: draft.document ?? undefined,
        });
        setMode('idle');
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Não foi possível alterar a memória.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3">
      {mode === 'idle' ? (
        <div className="flex gap-2">
          <Button variant="outline" onClick={edit}>
            Editar
          </Button>
          <Button variant="outline" onClick={() => setMode('delete')}>
            Excluir
          </Button>
        </div>
      ) : (
        <div
          className={
            mode === 'edit'
              ? 'min-w-0 space-y-3 pb-24 sm:rounded-xl sm:border sm:border-border sm:p-3'
              : 'space-y-3 rounded-xl border border-border p-3'
          }
        >
          {mode === 'edit' && draft ? (
            <>
              <Input
                aria-label="Título"
                className="text-base"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
              <DiaryEditor
                draft={draft}
                onChange={(body, document) =>
                  setDraft((previous) => (previous ? { ...previous, body, document } : previous))
                }
              />
              <TagInput
                value={draft.tags}
                onChange={(tags) =>
                  setDraft((previous) => (previous ? { ...previous, tags } : previous))
                }
              />
            </>
          ) : (
            <p>Excluir esta memória? A alteração será registrada localmente.</p>
          )}
          <div
            style={mode === 'edit' && keyboardInset ? { bottom: keyboardInset + 8 } : undefined}
            className={
              mode === 'edit'
                ? 'sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-2 rounded-xl border border-border bg-background/95 p-2 shadow-lg backdrop-blur sm:bottom-3'
                : 'flex gap-2'
            }
          >
            <Button
              className="flex-1 sm:flex-none"
              disabled={busy || (mode === 'edit' && !draft)}
              onClick={() => void apply()}
            >
              {busy ? 'Salvando…' : mode === 'delete' ? 'Confirmar exclusão' : 'Salvar alterações'}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setMode('idle')}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {mode === 'idle' && children}
    </section>
  );
}
