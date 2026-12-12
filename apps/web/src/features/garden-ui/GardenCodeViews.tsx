import { createGardenCodeView } from "./createGardenCodeView";
import { GardenInspector } from "./GardenInspector";
import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { createRoot } from "react-dom/client";
import { GardenWidget } from "./GardenWidget";
import { StudyInlineEditor } from "./StudyInlineEditor";
import { readTheme } from "./GardenMarkdown";

function Preview({
  source,
  save,
  editable,
}: {
  source: string;
  save: (value: string) => void;
  editable: boolean;
}) {
  if (readTheme(source)?.success) return null;
  return (
    <div className="not-prose w-full min-w-0 max-w-full space-y-2 font-sans">
      {editable && (
        <StudyInlineEditor key={source} source={source} save={save} />
      )}
      <GardenWidget source={source} onChange={editable ? save : undefined} />
      {editable && <GardenInspector source={source} save={save} />}
    </div>
  );
}

export const GardenCodeViews = Extension.create({
  name: "gardenCodeViews",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          nodeViews: {
            codeBlock(node, view, getPos) {
              const dom = document.createElement("div");
              if (node.attrs.language !== "garden") {
                return createGardenCodeView(node, view, getPos);
              }
              dom.className = "not-prose w-full min-w-0 max-w-full";
              dom.contentEditable = "false";
              const root = createRoot(dom);
              let current = node;
              const render = () =>
                root.render(
                  <Preview
                    source={current.textContent}
                    editable={view.editable}
                    save={(value) => {
                      const pos = getPos();
                      if (typeof pos !== "number" || !view.editable) return;
                      view.dispatch(
                        view.state.tr.insertText(
                          value,
                          pos + 1,
                          pos + current.nodeSize - 1,
                        ),
                      );
                    }}
                  />,
                );
              render();
              return {
                dom,
                update(next) {
                  if (
                    next.type !== current.type ||
                    next.attrs.language !== "garden"
                  )
                    return false;
                  const changed = !current.content.eq(next.content);
                  current = next;
                  if (changed) render();
                  return true;
                },
                stopEvent() {
                  return true;
                },
                ignoreMutation() {
                  return true;
                },
                destroy() {
                  queueMicrotask(() => root.unmount());
                },
              };
            },
          },
        },
      }),
    ];
  },
});
