import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorView, NodeView } from "@tiptap/pm/view";
import { createRoot } from "react-dom/client";
import { GardenCodeBlock } from "./GardenCodeBlock";
import { GardenCodeToolbar } from "./GardenCodeToolbar";

export function createGardenCodeView(
  node: ProseMirrorNode,
  view: EditorView,
  getPos: () => number | undefined,
): NodeView {
  const dom = document.createElement("div");
  dom.className =
    "not-prose garden-theme-scope w-full min-w-0 max-w-full rounded-lg border border-border";
  const toolbar = document.createElement("div");
  const preview = document.createElement("div");
  toolbar.contentEditable = "false";
  preview.contentEditable = "false";
  const pre = document.createElement("pre");
  pre.className = "m-0 overflow-x-auto p-3 text-sm";
  const code = document.createElement("code");
  pre.appendChild(code);
  dom.appendChild(toolbar);
  dom.appendChild(pre);
  dom.appendChild(preview);
  const toolbarRoot = createRoot(toolbar);
  const previewRoot = createRoot(preview);
  let current = node;
  let editing = !["mermaid", "math", "latex"].includes(node.attrs.language);
  const render = () => {
    const language = current.attrs.language || "plaintext";
    pre.hidden = !editing;
    preview.hidden = editing;
    toolbarRoot.render(
      <GardenCodeToolbar
        language={language}
        source={current.textContent}
        editing={editing}
        editable={view.editable}
        onToggle={() => {
          editing = !editing;
          render();
        }}
        onLanguage={(value) => {
          const pos = getPos();
          if (typeof pos !== "number" || !view.editable) return;
          view.dispatch(
            view.state.tr.setNodeMarkup(pos, undefined, {
              ...current.attrs,
              language: value,
            }),
          );
        }}
      />,
    );
    previewRoot.render(
      editing ? null : (
        <GardenCodeBlock source={current.textContent} language={language} />
      ),
    );
  };
  render();
  return {
    dom,
    contentDOM: code,
    update(next) {
      if (next.type !== current.type || next.attrs.language === "garden")
        return false;
      current = next;
      render();
      return true;
    },
    stopEvent(event) {
      return (
        toolbar.contains(event.target as Node) ||
        preview.contains(event.target as Node)
      );
    },
    ignoreMutation(mutation) {
      return mutation.type !== "selection" && !code.contains(mutation.target);
    },
    destroy() {
      queueMicrotask(() => {
        toolbarRoot.unmount();
        previewRoot.unmount();
      });
    },
  };
}
