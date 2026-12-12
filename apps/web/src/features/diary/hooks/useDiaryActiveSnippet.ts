import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";

export function useDiaryActiveSnippet(editor: Editor | null) {
  const activeSnippet = useEditorState({
    editor,
    selector: ({ editor: instance }) => {
      if (!instance?.isActive("codeBlock")) return null;
      const from = instance.state.selection.$from;
      return {
        code: from.parent.textContent,
        language: String(from.parent.attrs.language ?? "plaintext"),
        start: from.start(),
        end: from.end(),
      };
    },
  });
  return activeSnippet;
}
