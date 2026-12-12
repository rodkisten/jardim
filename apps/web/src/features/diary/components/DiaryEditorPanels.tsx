import type { Editor } from "@tiptap/core";
import type { useDiaryMarkdownState } from "../hooks/useDiaryMarkdown";
import { EditorContent, useEditorState } from "@tiptap/react";
import { lazy, Suspense, useDeferredValue, useMemo } from "react";
import { SelectionToolbar } from "../../editor/components/SelectionToolbar";
import { HashtagEditorSuggestions } from "../../editor/components/HashtagEditorSuggestions";
import { readTheme, themeStyle } from "../../garden-ui/GardenMarkdown";
import { gardenMarkdownParts } from "../../../utils/markdown-engine";
import { GardenThemeStudio } from "../../garden-ui/GardenThemeStudio";
import { applyNoteTheme } from "../lib/apply-note-theme";
import { setUpdateBlocker } from "../../../utils/update-guard";

const MarkdownEditor = lazy(() =>
  import("../../editor/components/MarkdownEditor").then((module) => ({
    default: module.MarkdownEditor,
  })),
);

type Props = {
  editor: Editor;
  immersive: boolean;
  markdownState: ReturnType<typeof useDiaryMarkdownState>;
  insert?: { text: string; nonce: number };
  onFiles?: (files: File[]) => void;
};

export function DiaryEditorPanels({
  editor,
  immersive,
  markdownState,
  insert,
  onFiles,
}: Props) {
  const {
    markdown,
    setMarkdown,
    markdownError,
    blocker,
    conversionPending,
    setConversionPending,
  } = markdownState;

  const visualDocument = useEditorState({
    editor,
    selector: ({ editor: instance }) => instance.state.doc,
  });
  const deferredDocument = useDeferredValue(visualDocument);
  const deferredMarkdown = useDeferredValue(markdown);

  const source = useMemo(() => {
    if (deferredMarkdown !== null) return deferredMarkdown;
    void deferredDocument;
    return editor.getMarkdown();
  }, [deferredMarkdown, deferredDocument, editor]);

  const theme = useMemo(
    () =>
      gardenMarkdownParts(source).flatMap((part) => {
        if (part.type !== "garden") return [];
        const result = readTheme(part.source);
        return result?.success ? [result.data] : [];
      })[0],
    [source],
  );

  return (
    <>
      {conversionPending && (
        <p role="status" className="px-3 py-1 text-xs text-muted-foreground">
          Atualizando prévia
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
      {markdown === null && (
        <GardenThemeStudio
          source={source}
          onChange={(next) => applyNoteTheme(editor, next)}
        />
      )}
      <div
        className={
          immersive
            ? "mx-auto w-full min-w-0 max-w-3xl flex-1 px-2 sm:px-6"
            : "w-full min-w-0 max-w-full"
        }
      >
        {markdown !== null && (
          <div className="min-w-0">
            <GardenThemeStudio source={markdown} onChange={setMarkdown} />
            <Suspense
              fallback={
                <p className="p-3 text-sm text-muted-foreground">
                  Carregando Markdown
                </p>
              }
            >
              <MarkdownEditor
                value={markdown}
                onChange={(nextSource) => {
                  setConversionPending(true);
                  setUpdateBlocker("markdown:" + blocker, true);
                  setMarkdown(nextSource);
                }}
                insert={insert}
                onFiles={onFiles}
              />
            </Suspense>
          </div>
        )}
        {markdown === null && (
          <div
            className="w-full min-w-0 max-w-full"
            style={theme ? themeStyle(theme) : undefined}
          >
            <EditorContent
              className={
                immersive
                  ? "w-full min-w-0 max-w-full [&_.tiptap]:min-h-[45dvh] [&_.tiptap]:outline-none"
                  : "w-full min-w-0 max-w-full [&_.tiptap]:min-h-32 [&_.tiptap]:outline-none"
              }
              editor={editor}
            />
            <SelectionToolbar editor={editor} />
            <HashtagEditorSuggestions editor={editor} />
          </div>
        )}
      </div>
    </>
  );
}
