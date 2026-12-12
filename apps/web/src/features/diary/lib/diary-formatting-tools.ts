import type { Editor } from "@tiptap/core";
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
} from "lucide-react";

export function createDiaryFormattingTools(editor: Editor, language: string) {
  const tools = [
    {
      label: "Título",
      Icon: Heading2,
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: "Citação",
      Icon: Quote,
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      label: "Snippet",
      Icon: Code2,
      run: () => editor.chain().focus().toggleCodeBlock({ language }).run(),
    },
    {
      label: "Realce",
      Icon: Highlighter,
      run: () => editor.chain().focus().toggleHighlight().run(),
    },
    {
      label: "Checklist",
      Icon: ListChecks,
      run: () => editor.chain().focus().toggleTaskList().run(),
    },
    {
      label: "Sublinhado",
      Icon: Underline,
      run: () => editor.chain().focus().toggleUnderline().run(),
    },
    {
      label: "Riscado",
      Icon: Strikethrough,
      run: () => editor.chain().focus().toggleStrike().run(),
    },
    {
      label: "Centralizar",
      Icon: AlignCenter,
      run: () => editor.chain().focus().setTextAlign("center").run(),
    },
    {
      label: "Nova nota / separador",
      Icon: Minus,
      run: () => editor.chain().focus().setHorizontalRule().run(),
    },
    {
      label: "Negrito",
      Icon: Bold,
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "Itálico",
      Icon: Italic,
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "Lista",
      Icon: List,
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: "Lista numerada",
      Icon: ListOrdered,
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: "Desfazer",
      Icon: Undo,
      run: () => editor.chain().focus().undo().run(),
    },
    {
      label: "Refazer",
      Icon: Redo,
      run: () => editor.chain().focus().redo().run(),
    },
  ];
  return tools;
}
