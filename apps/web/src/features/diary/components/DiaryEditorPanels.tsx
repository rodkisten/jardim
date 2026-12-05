import type { Editor } from '@tiptap/core';
import type { useDiaryMarkdownState } from '../hooks/useDiaryMarkdown';
import { EditorContent } from '@tiptap/react';
import { MarkdownEditor } from '../../editor/components/MarkdownEditor';
import { SelectionToolbar } from '../../editor/components/SelectionToolbar';
import { HashtagEditorSuggestions } from '../../editor/components/HashtagEditorSuggestions';
import { GardenThemeStudio } from '../../garden-ui/GardenThemeStudio';
import { GardenMarkdown } from '../../garden-ui/GardenMarkdown';
import { hasGardenMarkdown } from '../../../utils/markdown-engine';
import { setUpdateBlocker } from '../../../utils/update-guard';

type Props = {
  editor: Editor;
  immersive: boolean;
  markdownState: ReturnType<typeof useDiaryMarkdownState>;
  insert?: { text: string; nonce: number };
  onFiles?: (files: File[]) => void;
};

export function DiaryEditorPanels({ editor, immersive, markdownState, insert, onFiles }: Props) {
  const {
    markdown,
    setMarkdown,
    split,
    markdownError,
    blocker,
    conversionPending,
    setConversionPending,
    previewHtml,
  } = markdownState;
  return (
    <>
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
            <GardenThemeStudio source={markdown} onChange={setMarkdown} />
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
              hasGardenMarkdown(markdown) ? (
                <div className="jardim-rich-content prose max-w-none p-3">
                  <GardenMarkdown source={markdown} />
                </div>
              ) : (
                <div
                  className="jardim-rich-content prose max-w-none p-3"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              )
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
    </>
  );
}
