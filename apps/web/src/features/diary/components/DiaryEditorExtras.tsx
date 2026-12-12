import type { Editor } from "@tiptap/core";
import type { ContextType, Dispatch, SetStateAction } from "react";
import type { MediaContext } from "../../media/components/MediaNode";
import type { useDiaryActiveSnippet } from "../hooks/useDiaryActiveSnippet";
import { Button } from "@rodkisten/girassol/react";
import { languages, Snippet } from "../../../components/Snippet";
import { TechnicalContent } from "../../../components/TechnicalContent";
import { mediaMarker } from "../../../utils/markdown-media";

type Props = {
  editor: Editor;
  attachments: ContextType<typeof MediaContext>;
  markdown: string | null;
  setInsert: Dispatch<
    SetStateAction<{ text: string; nonce: number } | undefined>
  >;
  language: string;
  setLanguage: (value: string) => void;
  activeSnippet: ReturnType<typeof useDiaryActiveSnippet>;
};

export function DiaryEditorExtras({
  editor,
  attachments,
  markdown,
  setInsert,
  language,
  setLanguage,
  activeSnippet,
}: Props) {
  return (
    <>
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
                    setInsert({
                      text: mediaMarker(attachment.id!),
                      nonce: Date.now(),
                    });
                  else
                    editor
                      .chain()
                      .focus()
                      .insertContent({
                        type: "jardimMedia",
                        attrs: { id: attachment.id },
                      })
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
              if (editor.isActive("codeBlock"))
                editor
                  .chain()
                  .focus()
                  .updateAttributes("codeBlock", {
                    language: event.target.value,
                  })
                  .run();
            }}
          >
            {[...new Set([...languages, "mermaid", "math"])].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </details>
      {markdown === null &&
        activeSnippet &&
        ["mermaid", "math", "latex"].includes(activeSnippet.language) && (
          <TechnicalContent
            language={activeSnippet.language}
            source={activeSnippet.code}
          />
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
    </>
  );
}
