import { reportDuration } from "../../../app/observability/performance";
import { DiaryEditorToolbar } from "./DiaryEditorToolbar";
import { DiaryEditorPanels } from "./DiaryEditorPanels";
import { DiaryEditorExtras } from "./DiaryEditorExtras";
import {
  useDiaryMarkdownState,
  useDiaryMarkdownConversion,
} from "../hooks/useDiaryMarkdown";
import { useDiaryActiveSnippet } from "../hooks/useDiaryActiveSnippet";
import { useEditorSerialization } from "../hooks/useEditorSerialization";
import { createDiaryInitialState } from "../lib/diary-editor-config";
import { useWritingPreferences } from "../hooks/useWritingPreferences";
import { transferFiles } from "../../../utils/transfer-files";
import "../../../components/rich-content.css";
import { useContext, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { mediaMarker } from "../../../utils/markdown-media";
import { MediaContext } from "../../media/components/MediaNode";
import { useEditor } from "@tiptap/react";
import { MarkdownManager } from "@tiptap/markdown";
import { Slice } from "@tiptap/pm/model";
import { markdownRoundTripMatches } from "../../../utils/markdown-engine";
import { RichDocument } from "@rodkisten/jardim-contracts";
import type { Draft } from "../../../utils/draft";

const PASTE_MARKDOWN_PATTERN =
  /^(?:\s{0,3}(?:#{1,6}\s|`{3}|~{3}|>\s|[-*+]\s|\d+\.\s)|\s*\|)/m;

export function DiaryEditor({
  draft,
  onChange,
  noteId,
  onFiles,
  snapshotRef,
  containedImmersive = false,
}: {
  draft: Draft;
  onChange: (body: string, document: RichDocument | null) => void;
  noteId?: string;
  onFiles?: (files: File[]) => void;
  containedImmersive?: boolean;
  snapshotRef?: React.Ref<() => Pick<Draft, "body" | "document">>;
}) {
  const attachments = useContext(MediaContext);
  const { pendingEditor, serializationTimer, publishLatest } =
    useEditorSerialization(onChange);
  const preferences = useWritingPreferences();
  const { immersive, writingFont, writingSize } = preferences;
  const filesCallback = useRef(onFiles);
  filesCallback.current = onFiles;
  const photoInput = useRef<HTMLInputElement>(null);
  const insertionPosition = useRef<number | null>(null);
  const [initial] = useState(() => createDiaryInitialState(draft));
  const pasteCodec = useMemo(
    () => new MarkdownManager({ extensions: initial.extensions }),
    [initial.extensions],
  );
  const markdownState = useDiaryMarkdownState(initial.markdown);
  const { markdown, applying } = markdownState;
  const [insert, setInsert] = useState<{ text: string; nonce: number }>();
  const [language, setLanguage] = useState("typescript");

  const editor = useEditor({
    shouldRerenderOnTransaction: false,
    extensions: initial.extensions,
    content: initial.content,
    editorProps: {
      handleDOMEvents: {
        beforeinput: () => {
          if (import.meta.env.PROD && Math.random() < 0.1) {
            const start = performance.now();
            requestAnimationFrame(() =>
              reportDuration("editor.input", start, false, true),
            );
          }
          return false;
        },
      },
      handlePaste: (view, event) => {
        const files = transferFiles(event.clipboardData);
        if (files.length && filesCallback.current) {
          event.preventDefault();
          event.stopPropagation();
          insertionPosition.current = view.state.selection.from;
          filesCallback.current(files);
          return true;
        }
        const source = event.clipboardData?.getData("text/plain") ?? "";
        if (
          !source.includes("\n") ||
          view.state.selection.$from.parent.type.spec.code ||
          !PASTE_MARKDOWN_PATTERN.test(source)
        ) {
          return false;
        }
        try {
          const doc = view.state.schema.nodeFromJSON(pasteCodec.parse(source));
          doc.check();
          if (
            !markdownRoundTripMatches(source, pasteCodec.serialize(doc.toJSON()))
          ) {
            return false;
          }
          const transaction = view.state.tr.replaceSelection(
            new Slice(doc.content, 0, 0),
          );
          transaction.doc.check();
          event.preventDefault();
          view.dispatch(transaction.scrollIntoView());
          return true;
        } catch {
          return false;
        }
      },
      handleDrop: (view, event) => {
        const files = transferFiles(event.dataTransfer);
        if (!files.length || !filesCallback.current) return false;
        event.preventDefault();
        event.stopPropagation();
        insertionPosition.current =
          view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ??
          view.state.selection.from;
        filesCallback.current(files);
        return true;
      },
      attributes: {
        class:
          "jardim-rich-content prose max-w-none min-h-32 px-3 py-4 text-base outline-none break-words",
        "aria-label": "Conteúdo da memória",
      },
    },
    onUpdate: ({ editor: instance }) => {
      if (applying.current) return;
      pendingEditor.current = instance;
      if (serializationTimer.current !== null) {
        clearTimeout(serializationTimer.current);
      }
      // Keep ProseMirror responsive: serialize only once after the typing burst.
      serializationTimer.current = setTimeout(publishLatest, 160);
    },
    onBlur: () => publishLatest(),
  });

  useDiaryMarkdownConversion(editor, markdownState, onChange);

  useImperativeHandle(
    snapshotRef,
    () => () => {
      if (!editor) return { body: draft.body, document: draft.document };
      if (markdown !== null) return { body: markdown, document: null };
      const document = RichDocument.parse(editor.getJSON());
      const body = editor.getMarkdown();
      return { body, document };
    },
    [draft.body, draft.document, editor, markdown],
  );

  const visualMode = markdown === null;
  useEffect(() => {
    editor?.setEditable(visualMode);
  }, [editor, visualMode]);

  useEffect(() => {
    if (!noteId || !editor) return;
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ noteId: string; ids: string[] }>)
        .detail;
      if (!detail || detail.noteId !== noteId || !detail.ids.length) return;
      if (markdown !== null) {
        setInsert({
          text: detail.ids.map((id) => mediaMarker(id)).join("\n\n"),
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
            detail.ids.map((id) => ({ type: "jardimMedia", attrs: { id } })),
          )
          .run();
      }
      insertionPosition.current = null;
    };
    window.addEventListener("jardim:insert-attachments", listener);
    return () =>
      window.removeEventListener("jardim:insert-attachments", listener);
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
          "--jardim-writing-size":
            Math.max(16, Math.min(24, writingSize)) + "px",
        } as import("react").CSSProperties
      }
      className={
        containedImmersive
          ? "min-w-0 max-w-full bg-background"
          : immersive
          ? "fixed inset-0 z-[45] flex min-w-0 flex-col overflow-y-auto overscroll-contain bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          : "min-w-0 max-w-full rounded-xl border border-border/60 bg-background"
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
          event.currentTarget.value = "";
          if (files.length) onFiles?.(files);
        }}
      />
      <DiaryEditorToolbar
        editor={editor}
        attachments={attachments}
        preferences={preferences}
        containedImmersive={containedImmersive}
        markdownState={markdownState}
        setInsert={setInsert}
        language={language}
        onFiles={onFiles}
        choosePhoto={choosePhoto}
      />
      <DiaryEditorPanels
        editor={editor}
        immersive={immersive || containedImmersive}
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
