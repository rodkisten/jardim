 M apps/web/src/features/garden-ui/GardenCodeViews.tsx
 M apps/web/src/features/memory/components/RichMemory.tsx
 M tests/markdown-engine.test.ts
import { MermaidDiagram } from '../../components/MermaidDiagram';
import { GardenInspector } from './GardenInspector';
import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { createRoot } from 'react-dom/client';
import { GardenWidget } from './GardenWidget';
import { readTheme } from './GardenMarkdown';

function Preview({ source, save }: { source: string; save: (value: string) => void }) {
  if (readTheme(source)?.success) return null;
  return (
    <div className="not-prose space-y-2 font-sans">
      <GardenWidget source={source} />
      <GardenInspector source={source} save={save} />
    </div>
  );
}

export const GardenCodeViews = Extension.create({
  name: 'gardenCodeViews',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          nodeViews: {
            codeBlock(node, view, getPos) {
              const dom = document.createElement('div');
              if (node.attrs.language === 'mermaid') {
                const preview = document.createElement('div');
                preview.contentEditable = 'false';
                const pre = document.createElement('pre');
                const code = document.createElement('code');
                pre.appendChild(code);
                dom.appendChild(preview);
                dom.appendChild(pre);
                const root = createRoot(preview);
                let current = node;
                const render = () => root.render(<MermaidDiagram source={current.textContent} />);
                render();
                return {
                  dom,
                  contentDOM: code,
                  update(next) {
                    if (next.type !== current.type || next.attrs.language !== 'mermaid')
                      return false;
                    const changed = !current.content.eq(next.content);
                    current = next;
                    if (changed) render();
                    return true;
                  },
                  stopEvent(event) {
                    return preview.contains(event.target as Node);
                  },
                  ignoreMutation(mutation) {
                    return preview.contains(mutation.target);
                  },
                  destroy() {
                    queueMicrotask(() => root.unmount());
                  },
                };
              }
              if (node.attrs.language !== 'garden') {
                const pre = document.createElement('pre');
                const code = document.createElement('code');
                pre.appendChild(code);
                dom.appendChild(pre);
                return {
                  dom,
                  contentDOM: code,
                  update(next) {
                    return next.type === node.type && next.attrs.language === node.attrs.language;
                  },
                };
              }
              dom.contentEditable = 'false';
              const root = createRoot(dom);
              let current = node;
              const render = () =>
                root.render(
                  <Preview
                    key={current.textContent}
                    source={current.textContent}
                    save={(value) => {
                      const pos = getPos();
                      if (typeof pos !== 'number' || !view.editable) return;
                      view.dispatch(
                        view.state.tr.insertText(value, pos + 1, pos + current.nodeSize - 1),
                      );
                    }}
                  />,
                );
              render();
              return {
                dom,
                update(next) {
                  if (next.type !== current.type || next.attrs.language !== 'garden') return false;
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
