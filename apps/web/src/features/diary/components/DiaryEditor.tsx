import { DiaryEditorToolbar } from './DiaryEditorToolbar';
import { DiaryEditorPanels } from './DiaryEditorPanels';
import { DiaryEditorExtras } from './DiaryEditorExtras';
import { useDiaryMarkdownState, useDiaryMarkdownConversion } from '../hooks/useDiaryMarkdown';
import { useDiaryActiveSnippet } from '../hooks/useDiaryActiveSnippet';
import { useEditorSerialization } from '../hooks/useEditorSerialization';
import { createDiaryExtensions, createDiaryContent } from '../lib/diary-editor-config';
import { useWritingPreferences } from '../hooks/useWritingPreferences';
import { transferFiles } from '../../../utils/transfer-files';
import '../../../components/rich-content.css';
import { useContext, useEffect, useRef, useState } from 'react';
import { hasGardenMarkdown } from '../../../utils/markdown-engine';
import { mediaMarker } from '../../../utils/markdown-media';
import { MediaContext } from '../../media/components/MediaNode';
import { useEditor } from '@tiptap/react';
import type { RichDocument } from '@rodkisten/jardim-contracts';
import type { Draft } from '../../../utils/draft';
export function DiaryEditor({
  draft,
  onChange,
  noteId,
  onFiles,
}: {
  draft: Draft;
  onChange: (body: string, document: RichDocument) => void;
  noteId?: string;
  onFiles?: (files: File[]) => void;
}) {
  const attachments = useContext(MediaContext);
  const { pendingEditor, serializationTimer, publishLatest } = useEditorSerialization(onChange);
  const preferences = useWritingPreferences();
  const { immersive, writingFont, writingSize } = preferences;
  const filesCallback = useRef(onFiles);
  filesCallback.current = onFiles;
  const photoInput = useRef<HTMLInputElement>(null);
  const insertionPosition = useRef<number | null>(null);
  const markdownState = useDiaryMarkdownState(
    hasGardenMarkdown(draft.body) ? draft.body : null,
  );
  const { markdown, applying } = markdownState;
  const liveState = useRef(markdownState);
  liveState.current = markdownState;
  const [insert, setInsert] = useState<{ text: string; nonce: number }>();
  const [language, setLanguage] = useState('typescript');
  const editor = useEditor({
    shouldRerenderOnTransaction: false,
    extensions: createDiaryExtensions(),
    content: createDiaryContent(draft),
    editorProps: {
      handlePaste: (_view, event) => {
        const files = transferFiles(event.clipboardData);
        if (files.length && filesCallback.current) {
          event.preventDefault();
          event.stopPropagation();
          insertionPosition.current = _view.state.selection.from;
          filesCallback.current?.(files);
          return true;
        }
        return false;
      },
      handleDrop: (view, event) => {
        const files = transferFiles(event.dataTransfer);
        if (!files.length || !filesCallback.current) return false;
        event.preventDefault();
        event.stopPropagation();
        insertionPosition.current =
          view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ??
          view.state.selection.from;
        filesCallback.current?.(files);
        return true;
      },
      attributes: {
        class:
          'jardim-rich-content prose max-w-none min-h-48 p-3 text-base outline-none break-words',
        'aria-label': 'Conteúdo da memória',
      },
    },
    onUpdate: ({ editor }) => {
      if (applying.current) return;
      const state = liveState.current;
      if (state.markdown !== null && state.split) {
        state.setMarkdown(editor.getMarkdown());
      }
      pendingEditor.current = editor;
      if (serializationTimer.current !== null) clearTimeout(serializationTimer.current);
      // Keep ProseMirror responsive: serialize only once after the typing burst.
      serializationTimer.current = setTimeout(publishLatest, 160);
    },
    onBlur: () => publishLatest(),
  });
  useDiaryMarkdownConversion(editor, markdownState, onChange);
  useEffect(() => {
    editor?.setEditable(markdown === null || (markdownState.split && !markdownState.conversionPending && !markdownState.markdownError));
  }, [editor, markdown, markdownState.split, markdownState.conversionPending, markdownState.markdownError]);
  useEffect(() => {
    if (!noteId || !editor) return;
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ noteId: string; ids: string[] }>).detail;
      if (!detail || detail.noteId !== noteId || !detail.ids.length) return;
      if (markdown !== null) {
        setInsert({
          text: detail.ids.map((id) => mediaMarker(id)).join('\n\n'),
          nonce: Date.now(),
        });
      } else {
        const at = Math.min(
          insertionPosition.current ?? editor.state.selection.from,
          editor.state.doc.content.size,
        );
        editor
          .chain()
          .insertContentAt(
            at,
            detail.ids.map((id) => ({ type: 'jardimMedia', attrs: { id } })),
          )
          .run();
      }
      insertionPosition.current = null;
    };
    window.addEventListener('jardim:insert-attachments', listener);
    return () => window.removeEventListener('jardim:insert-attachments', listener);
  }, [editor, markdown, noteId]);
  const choosePhoto = () => {
    insertionPosition.current = editor?.state.selection.from ?? null;
    photoInput.current?.click();
  };
  const activeSnippet = useDiaryActiveSnippet(editor);
  if (!editor) return null;
  return (
    <div
      data-writing-font={writingFont}
      style={
        {
          '--jardim-writing-size': Math.max(16, Math.min(24, writingSize)) + 'px',
        } as import('react').CSSProperties
      }
      className={
        immersive
          ? 'fixed inset-0 z-[45] flex min-w-0 flex-col overflow-y-auto overscroll-contain bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]'
          : 'min-w-0 max-w-full rounded-xl border border-border/60 bg-card/40'
      }
    >
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = '';
          if (files.length) onFiles?.(files);
        }}
      />
      <DiaryEditorToolbar
        editor={editor}
        attachments={attachments}
        preferences={preferences}
        markdownState={markdownState}
        setInsert={setInsert}
        language={language}
        onFiles={onFiles}
        choosePhoto={choosePhoto}
      />
      <DiaryEditorPanels
        editor={editor}
        immersive={immersive}
        markdownState={markdownState}
        insert={insert}
        onFiles={onFiles}
      />
      <DiaryEditorExtras
        editor={editor}
        attachments={attachments}
        markdown={markdown}
        setInsert={setInsert}
        language={language}
        setLanguage={setLanguage}
        activeSnippet={activeSnippet}
      />
    </div>
  );
}
