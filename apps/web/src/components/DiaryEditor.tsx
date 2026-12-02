import { HashtagEditorSuggestions } from './HashtagEditorSuggestions';
import { transferFiles } from '../utils/transfer-files';
import { recordPerformance } from '../utils/editor-performance';
import './rich-content.css';
import { markdownRoundTripMatches } from '../utils/markdown-engine';
import { embedUrl } from '../utils/cultural-link';
import { safeWebUrl } from '../utils/link-preview';
import { renderInWorker } from '../utils/markdown-worker-client';
import { useCallback, useEffect, useId, useRef } from 'react';
import { setUpdateBlocker } from '../utils/update-guard';
import { TableKit } from '@tiptap/extension-table';
import { TableTools } from './TableTools';
import { TechnicalContent } from './TechnicalContent';
import { BlockOutline } from './BlockOutline';
import { BlockMenu } from './BlockMenu';
import { SelectionToolbar } from './SelectionToolbar';
import { MarkdownEditor } from './MarkdownEditor';
import { mediaMarker } from '../utils/markdown-media';
import { CulturalEmbedNode } from './CulturalEmbedNode';
import { MediaContext, MediaNode } from './MediaNode';
import { useContext } from 'react';
import { languages, Snippet } from './Snippet';
import { useState } from 'react';
import { Markdown } from '@tiptap/markdown';
import Highlight from '@tiptap/extension-highlight';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import TextAlign from '@tiptap/extension-text-align';
import Typography from '@tiptap/extension-typography';
import { useEditor, EditorContent, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Undo,
  Redo,
  Heading2,
  Quote,
  Code2,
  Highlighter,
  ListChecks,
  Underline,
  Strikethrough,
  AlignCenter,
  Minus,
  Type,
  ChevronDown,
  ImagePlus,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { Button } from '@rodkisten/girassol/react';
import { RichDocument } from '@rodkisten/jardim-contracts';
import type { Draft } from '../utils/draft';
function normalizeSocialBlocks(content: import('@tiptap/core').JSONContent[] = []) {
  return content.map((node) => {
    if (node.type !== 'paragraph' || !node.content?.length) return node;
    if (
      !node.content.every(
        (part) => part.type === 'text' && !part.marks?.some((mark) => mark.type !== 'link'),
      )
    )
      return node;
    const text = node.content
      .map((part) => part.text ?? '')
      .join('')
      .trim();
    const url = /^https?:\/\/\S+$/i.test(text) && safeWebUrl(text);
    return url
      ? {
          type: 'jardimCulturalEmbed',
          attrs: { href: url.href, mode: embedUrl(url.href) ? 'embed' : 'card' },
        }
      : node;
  });
}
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
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const serializationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingEditor = useRef<import('@tiptap/core').Editor | null>(null);
  const publishLatest = useCallback(() => {
    if (serializationTimer.current !== null) clearTimeout(serializationTimer.current);
    serializationTimer.current = null;
    const instance = pendingEditor.current;
    if (!instance || instance.isDestroyed) return;
    pendingEditor.current = null;
    const parsed = RichDocument.safeParse(instance.getJSON());
    if (parsed.success) onChangeRef.current(instance.getText(), parsed.data);
  }, []);
  const [immersive, setImmersive] = useState(false);
  const [writingFont, setWritingFont] = useState(() => {
    try {
      return localStorage.getItem('jardim-writing-font') || 'editorial';
    } catch {
      return 'editorial';
    }
  });
  const [writingSize, setWritingSize] = useState(() => {
    try {
      return Number(localStorage.getItem('jardim-writing-size')) || 18;
    } catch {
      return 18;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('jardim-writing-font', writingFont);
      localStorage.setItem('jardim-writing-size', String(writingSize));
    } catch {
      /* Preferences remain available for this session. */
    }
  }, [writingFont, writingSize]);
  const immersiveButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!immersive) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setImmersive(false);
    };
    window.addEventListener('keydown', escape);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', escape);
    };
  }, [immersive]);
  const filesCallback = useRef(onFiles);
  filesCallback.current = onFiles;
  const photoInput = useRef<HTMLInputElement>(null);
  const insertionPosition = useRef<number | null>(null);
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [split, setSplit] = useState(false),
    [markdownError, setMarkdownError] = useState('');
  const blocker = useId(),
    applying = useRef(false);
  const [conversionPending, setConversionPending] = useState(false);
  const [previewSource, setPreviewSource] = useState('');
  const [previewHtml, setPreviewHtml] = useState('');
  useEffect(() => {
    if (!split) return;
    let active = true;
    void renderInWorker(previewSource)
      .then((html) => {
        if (active) setPreviewHtml(html);
      })
      .catch(() => {
        if (active) setPreviewHtml('');
      });
    return () => {
      active = false;
    };
  }, [split, previewSource]);
  const [insert, setInsert] = useState<{ text: string; nonce: number }>();
  const [language, setLanguage] = useState('typescript');
  const editor = useEditor({
    extensions: [
      TableKit.configure({ table: { resizable: false } }),
      MediaNode,
      CulturalEmbedNode,
      Markdown,
      Highlight,
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Typography,
      StarterKit.configure({ link: { autolink: true, linkOnPaste: true, openOnClick: false } }),
      Placeholder.configure({ placeholder: 'O que você quer lembrar de hoje?' }),
    ],
    content: draft.document
      ? {
          type: 'doc',
          content: normalizeSocialBlocks(
            draft.document.content as import('@tiptap/core').JSONContent[] | undefined,
          ),
        }
      : {
          type: 'doc',
          content: normalizeSocialBlocks(
            draft.body.split('\n').map((line) => ({
              type: 'paragraph',
              content: line ? [{ type: 'text', text: line }] : [],
            })),
          ),
        },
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
      pendingEditor.current = editor;
      if (serializationTimer.current !== null) clearTimeout(serializationTimer.current);
      // Keep ProseMirror responsive: serialize only once after the typing burst.
      serializationTimer.current = setTimeout(publishLatest, 160);
    },
    onBlur: () => publishLatest(),
  });
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') publishLatest();
    };
    document.addEventListener('visibilitychange', onHidden, true);
    window.addEventListener('pagehide', publishLatest, true);
    return () => {
      document.removeEventListener('visibilitychange', onHidden, true);
      window.removeEventListener('pagehide', publishLatest, true);
      publishLatest();
    };
  }, [publishLatest]);
  useEffect(() => {
    return () => setUpdateBlocker('markdown:' + blocker, false);
  }, [blocker]);
  useEffect(() => {
    if (!editor || markdown === null) return;
    setConversionPending(true);
    setUpdateBlocker('markdown:' + blocker, true);
    const timer = setTimeout(() => {
      setPreviewSource(markdown);
      const started = performance.now();
      const previous = editor.getJSON();
      try {
        applying.current = true;
        const applied = editor.commands.setContent(markdown, {
          contentType: 'markdown',
          emitUpdate: false,
          errorOnInvalidContent: true,
        });
        if (!applied) throw new Error('Não foi possível converter o documento.');
        if (!markdownRoundTripMatches(markdown, editor.getMarkdown())) {
          throw new Error(
            'A conversão visual alterou a estrutura do Markdown. O original foi mantido; revise os blocos incompatíveis antes de publicar.',
          );
        }
        const parsed = RichDocument.safeParse(editor.getJSON());
        if (!parsed.success) {
          throw new Error(
            parsed.error.issues.map((issue) => issue.message).join('; ') +
              ' (JSON: ' +
              JSON.stringify(editor.getJSON()).length +
              ' caracteres)',
          );
        }
        setMarkdownError('');
        setUpdateBlocker('markdown:' + blocker, false);
        onChange(editor.getText(), parsed.data);
      } catch (error) {
        editor.commands.setContent(previous, { emitUpdate: false });
        setMarkdownError(error instanceof Error ? error.message : String(error));
        setUpdateBlocker('markdown:' + blocker, true);
      } finally {
        applying.current = false;
        setConversionPending(false);
        recordPerformance('tiptap.conversion', started);
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [markdown, editor, blocker]);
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
  const activeSnippet = useEditorState({
    editor,
    selector: ({ editor: instance }) => {
      if (!instance?.isActive('codeBlock')) return null;
      const from = instance.state.selection.$from;
      return {
        code: from.parent.textContent,
        language: String(from.parent.attrs.language ?? 'plaintext'),
        start: from.start(),
        end: from.end(),
      };
    },
  });
  if (!editor) return null;
  const tools = [
    {
      label: 'Título',
      Icon: Heading2,
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    { label: 'Citação', Icon: Quote, run: () => editor.chain().focus().toggleBlockquote().run() },
    {
      label: 'Snippet',
      Icon: Code2,
      run: () => editor.chain().focus().toggleCodeBlock({ language }).run(),
    },
    {
      label: 'Realce',
      Icon: Highlighter,
      run: () => editor.chain().focus().toggleHighlight().run(),
    },
    {
      label: 'Checklist',
      Icon: ListChecks,
      run: () => editor.chain().focus().toggleTaskList().run(),
    },
    {
      label: 'Sublinhado',
      Icon: Underline,
      run: () => editor.chain().focus().toggleUnderline().run(),
    },
    {
      label: 'Riscado',
      Icon: Strikethrough,
      run: () => editor.chain().focus().toggleStrike().run(),
    },
    {
      label: 'Centralizar',
      Icon: AlignCenter,
      run: () => editor.chain().focus().setTextAlign('center').run(),
    },
    {
      label: 'Nova nota / separador',
      Icon: Minus,
      run: () => editor.chain().focus().setHorizontalRule().run(),
    },
    { label: 'Negrito', Icon: Bold, run: () => editor.chain().focus().toggleBold().run() },
    { label: 'Itálico', Icon: Italic, run: () => editor.chain().focus().toggleItalic().run() },
    { label: 'Lista', Icon: List, run: () => editor.chain().focus().toggleBulletList().run() },
    {
      label: 'Lista numerada',
      Icon: ListOrdered,
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    { label: 'Desfazer', Icon: Undo, run: () => editor.chain().focus().undo().run() },
    { label: 'Refazer', Icon: Redo, run: () => editor.chain().focus().redo().run() },
  ];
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
          : 'min-w-0 max-w-full rounded-xl bg-card/30'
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
      <div
        className={
          immersive
            ? 'sticky top-0 z-10 border-b border-border/50 bg-background p-2'
            : 'border-b border-border/50 p-1'
        }
      >
        <div className="flex min-w-0 flex-wrap items-center gap-0.5 sm:gap-1 [&_button]:shrink-0 [&_button]:max-sm:px-2">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button type="button" size="sm" variant="ghost" aria-label="Modo do editor">
                {markdown === null ? 'Visual' : split ? 'Split' : 'Markdown'}{' '}
                <ChevronDown className="size-3" />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                collisionPadding={12}
                className="z-[100] min-w-36 rounded-xl border border-border bg-card p-1 shadow-xl"
              >
                {(['Visual', 'Markdown', 'Split'] as const).map((mode) => (
                  <DropdownMenu.Item
                    key={mode}
                    disabled={mode === 'Visual' && (!!markdownError || conversionPending)}
                    className="rounded px-3 py-2 text-sm outline-none focus:bg-muted data-[disabled]:opacity-40"
                    onSelect={() => {
                      if (mode === 'Visual') {
                        editor.setEditable(true);
                        setMarkdown(null);
                        setSplit(false);
                        return;
                      }
                      if (markdown === null) {
                        setInsert(undefined);
                        setMarkdown(editor.getMarkdown());
                      }
                      editor.setEditable(false);
                      setSplit(mode === 'Split');
                    }}
                  >
                    {mode}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          {markdown === null && (
            <>
              <BlockMenu
                editor={editor}
                attachments={attachments}
                onPhoto={onFiles ? choosePhoto : undefined}
              />
              <BlockOutline editor={editor} />
              <TableTools editor={editor} />
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <Button type="button" variant="ghost" size="sm" aria-label="Formatar texto">
                    <Type className="size-4" /> <span className="hidden sm:inline">Formatar</span>{' '}
                    <ChevronDown className="size-3" />
                  </Button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={5}
                    className="z-[100] max-h-[min(60dvh,var(--radix-dropdown-menu-content-available-height))] min-w-44 overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-xl"
                  >
                    {tools.map(({ label, Icon, run }) => (
                      <DropdownMenu.Item
                        key={label}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
                        onSelect={run}
                      >
                        <Icon className="size-4" /> {label}
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </>
          )}
          {onFiles && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label="Adicionar imagem"
              onMouseDown={(event) => event.preventDefault()}
              onClick={choosePhoto}
            >
              <ImagePlus className="size-4" /> Imagem
            </Button>
          )}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button type="button" variant="ghost" size="sm" aria-label="Tipografia">
                <Type className="size-4" /> Aa
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                collisionPadding={12}
                className="z-[100] min-w-48 rounded-xl border border-border bg-card p-2 shadow-xl"
              >
                <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
                  Fonte de escrita
                </DropdownMenu.Label>
                <DropdownMenu.RadioGroup value={writingFont} onValueChange={setWritingFont}>
                  {Object.entries({
                    editorial: 'Editorial · serif',
                    sans: 'Sans-serif',
                    mono: 'Monoespaçada',
                  }).map(([value, label]) => (
                    <DropdownMenu.RadioItem
                      key={value}
                      value={value}
                      className="rounded px-3 py-2 text-sm outline-none focus:bg-muted data-[state=checked]:text-primary"
                    >
                      {label}
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
                <DropdownMenu.Separator className="my-1 h-px bg-border" />
                <DropdownMenu.Label className="px-2 py-1 text-xs text-muted-foreground">
                  Tamanho
                </DropdownMenu.Label>
                <DropdownMenu.RadioGroup
                  value={String(writingSize)}
                  onValueChange={(value) => setWritingSize(Number(value))}
                >
                  {[16, 18, 20, 22, 24].map((size) => (
                    <DropdownMenu.RadioItem
                      key={size}
                      value={String(size)}
                      className="rounded px-3 py-2 text-sm outline-none focus:bg-muted data-[state=checked]:text-primary"
                    >
                      {size} px
                    </DropdownMenu.RadioItem>
                  ))}
                </DropdownMenu.RadioGroup>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <button
            ref={immersiveButton}
            type="button"
            className="ml-auto shrink-0 rounded-lg p-2 text-muted-foreground hover:bg-muted"
            aria-label={immersive ? 'Sair do modo de escrita' : 'Expandir editor'}
            aria-pressed={immersive}
            onClick={() => setImmersive((value) => !value)}
          >
            {immersive ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </button>
        </div>
      </div>
      {conversionPending && (
        <p role="status" className="px-3 py-1 text-xs text-muted-foreground">
          Atualizando prévia…
        </p>
      )}
      {markdownError && (
        <p
          role="alert"
          className="m-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {markdownError}
        </p>
      )}
      <div
        className={
          split && markdown !== null
            ? 'grid min-w-0 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0'
            : immersive
              ? 'mx-auto w-full max-w-3xl flex-1 px-2 sm:px-6'
              : ''
        }
      >
        {markdown !== null && (
          <div className="min-w-0">
            <MarkdownEditor
              value={markdown}
              onChange={(source) => {
                setConversionPending(true);
                setUpdateBlocker('markdown:' + blocker, true);
                setMarkdown(source);
              }}
              insert={insert}
              onFiles={onFiles}
            />
          </div>
        )}
        {(markdown === null || split) && (
          <div className="min-w-0">
            {split && markdown !== null ? (
              <div
                className="jardim-rich-content prose max-w-none p-3"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <>
                <EditorContent
                  className="min-h-[35dvh] min-w-0 [&_.tiptap]:min-h-[35dvh] [&_.tiptap]:outline-none"
                  editor={editor}
                />
                <SelectionToolbar editor={editor} />
                <HashtagEditorSuggestions editor={editor} />
              </>
            )}
          </div>
        )}
      </div>

      <details className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
        <summary className="cursor-pointer select-none">
          Mais opções · snippets e anexos existentes
        </summary>
        <div className="mt-3 flex flex-wrap gap-2">
          {attachments
            .filter((attachment) => attachment.id)
            .map((attachment) => (
              <Button
                key={attachment.id}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (markdown !== null)
                    setInsert({ text: mediaMarker(attachment.id!), nonce: Date.now() });
                  else
                    editor
                      .chain()
                      .focus()
                      .insertContent({ type: 'jardimMedia', attrs: { id: attachment.id } })
                      .run();
                }}
              >
                Inserir {attachment.name}
              </Button>
            ))}
        </div>
        <label className="mt-3 flex items-center gap-2">
          Linguagem do snippet
          <select
            className="min-w-0 rounded border border-border bg-card p-2 text-base"
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value);
              if (editor.isActive('codeBlock'))
                editor
                  .chain()
                  .focus()
                  .updateAttributes('codeBlock', { language: event.target.value })
                  .run();
            }}
          >
            {[...new Set([...languages, 'mermaid', 'math'])].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </details>
      {markdown === null &&
        activeSnippet &&
        ['mermaid', 'math', 'latex'].includes(activeSnippet.language) && (
          <TechnicalContent language={activeSnippet.language} source={activeSnippet.code} />
        )}
      {markdown === null && activeSnippet && (
        <Snippet
          code={activeSnippet.code}
          language={activeSnippet.language}
          onChange={(value) => {
            const { start, end } = activeSnippet;
            const tr = editor.state.tr;
            if (value) tr.replaceWith(start, end, editor.schema.text(value));
            else tr.delete(start, end);
            editor.view.dispatch(tr);
          }}
        />
      )}
    </div>
  );
}
