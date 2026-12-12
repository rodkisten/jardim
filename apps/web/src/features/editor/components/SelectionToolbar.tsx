import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Highlighter,
} from "lucide-react";

type SelectionRange = { from: number; to: number } | null;

export function SelectionToolbar({ editor }: { editor: Editor }) {
  const [position, setPosition] = useState<{ x: number; y: number } | null>(
    null,
  );

  const selection = useEditorState({
    editor,
    selector: ({ editor: instance }): SelectionRange => {
      const { from, to, empty } = instance.state.selection;
      if (empty || !instance.isEditable || !instance.isFocused) return null;
      return { from, to };
    },
    equalityFn: (a, b) => a?.from === b?.from && a?.to === b?.to,
  });

  useEffect(() => {
    if (!selection) {
      setPosition(null);
      return;
    }

    const update = () => {
      try {
        const start = editor.view.coordsAtPos(selection.from);
        const end = editor.view.coordsAtPos(selection.to);
        const viewport = window.visualViewport;
        const left = viewport?.offsetLeft ?? 0;
        const width = viewport?.width ?? window.innerWidth;
        const top = viewport?.offsetTop ?? 0;
        setPosition({
          x: Math.max(
            left + 8,
            Math.min((start.left + end.right) / 2 - 110, left + width - 228),
          ),
          y: Math.max(top + 8, start.top - 48),
        });
      } catch {
        setPosition(null);
      }
    };

    update();
    window.addEventListener("scroll", update, true);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [editor, selection]);

  if (!position) return null;

  const actions = [
    {
      label: "Negrito",
      Icon: Bold,
      mark: "bold",
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "Itálico",
      Icon: Italic,
      mark: "italic",
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "Sublinhado",
      Icon: Underline,
      mark: "underline",
      run: () => editor.chain().focus().toggleUnderline().run(),
    },
    {
      label: "Riscado",
      Icon: Strikethrough,
      mark: "strike",
      run: () => editor.chain().focus().toggleStrike().run(),
    },
    {
      label: "Realce",
      Icon: Highlighter,
      mark: "highlight",
      run: () => editor.chain().focus().toggleHighlight().run(),
    },
  ];

  return createPortal(
    <div
      role="toolbar"
      aria-label="Formatar seleção"
      className="fixed z-50 flex rounded-xl border border-border bg-card p-1 shadow-xl"
      style={{ left: position.x, top: position.y }}
    >
      {actions.map(({ label, Icon, mark, run }) => (
        <button
          key={mark}
          type="button"
          aria-label={label}
          aria-pressed={editor.isActive(mark)}
          onPointerDown={(event) => event.preventDefault()}
          onClick={run}
          className="rounded-lg p-2.5 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>,
    document.body,
  );
}
