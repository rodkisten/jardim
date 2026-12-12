import { useCallback, useEffect, useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { useHashtagCatalog } from "../../../hooks/useHashtagCatalog";
import {
  inlineHashtagAtCursor,
  suggestHashtags,
} from "../../../utils/hashtag-suggestions";

type ActiveHashtag = { from: number; to: number; query: string } | null;

export function HashtagEditorSuggestions({ editor }: { editor: Editor }) {
  const { candidates } = useHashtagCatalog();
  const [selected, setSelected] = useState(0);
  const [dismissedKey, setDismissedKey] = useState("");
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(
    null,
  );

  const current = useEditorState({
    editor,
    selector: ({ editor: instance }): ActiveHashtag => {
      const { selection } = instance.state;
      if (
        !selection.empty ||
        selection.$from.parent.type.name === "codeBlock" ||
        selection.$from
          .marks()
          .some(
            (mark) => mark.type.name === "link" || mark.type.name === "code",
          )
      ) {
        return null;
      }
      const before = selection.$from.parent.textBetween(
        0,
        selection.$from.parentOffset,
        "\n",
        "\0",
      );
      const match = inlineHashtagAtCursor(before);
      return match
        ? {
            from: selection.from - match.length,
            to: selection.from,
            query: match.query,
          }
        : null;
    },
    equalityFn: (a, b) =>
      a?.from === b?.from && a?.to === b?.to && a?.query === b?.query,
  });

  const activeKey = current
    ? `${current.from}:${current.to}:${current.query}`
    : "";
  const suggestions = current ? suggestHashtags(candidates, current.query) : [];
  const visible =
    !!current && activeKey !== dismissedKey && suggestions.length > 0;

  useEffect(() => {
    if (!current || !visible) {
      setAnchor(null);
      return;
    }
    const update = () => {
      try {
        const position = editor.view.coordsAtPos(current.to);
        setAnchor({
          top: Math.max(
            8,
            Math.min(window.innerHeight - 240, position.bottom + 8),
          ),
          left: Math.max(8, Math.min(window.innerWidth - 280, position.left)),
        });
      } catch {
        setAnchor(null);
      }
    };
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [editor, current, visible]);

  useEffect(() => setSelected(0), [activeKey]);

  const insert = useCallback(
    (tag: string) => {
      if (!current) return;
      editor
        .chain()
        .focus()
        .insertContentAt(
          { from: current.from, to: current.to },
          "#" + tag + " ",
        )
        .run();
      setDismissedKey(activeKey);
    },
    [editor, current, activeKey],
  );

  useEffect(() => {
    if (!visible) return;
    const keydown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        setSelected((n) => (n + 1) % suggestions.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        setSelected((n) => (n - 1 + suggestions.length) % suggestions.length);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setDismissedKey(activeKey);
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        insert(suggestions[selected % suggestions.length].tag);
      }
    };
    // Capture before ProseMirror processes Enter as a new paragraph.
    editor.view.dom.addEventListener("keydown", keydown, true);
    return () => editor.view.dom.removeEventListener("keydown", keydown, true);
  }, [editor, activeKey, visible, selected, suggestions, insert]);

  if (!visible || !anchor) return null;

  return (
    <div
      role="listbox"
      aria-label="Completar hashtag"
      style={anchor}
      className="fixed z-[100] max-h-64 w-[min(272px,calc(100vw-16px))] overflow-y-auto rounded-xl border border-border bg-card p-1 text-card-foreground shadow-xl"
    >
      {suggestions.map((item, i) => (
        <button
          key={item.tag}
          type="button"
          role="option"
          aria-selected={selected === i}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm aria-selected:bg-muted hover:bg-muted"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => insert(item.tag)}
        >
          <span className="truncate">#{item.tag}</span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {item.count}
          </span>
        </button>
      ))}
    </div>
  );
}
