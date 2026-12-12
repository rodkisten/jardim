import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { scanScriptureReferences } from "../faith/pages/scripture-scanner";
import { ScriptureInline } from "./ScriptureInline";

type Target = { element: HTMLElement; label: string };

export function ScriptureHtml({ html }: { html: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [targets, setTargets] = useState<Target[]>([]);
  useLayoutEffect(() => {
    const container = root.current;
    if (!container) return;
    // The upstream Markdown engine sanitizes this HTML before rendering.
    container.innerHTML = html;
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    const next: Target[] = [];
    for (const node of nodes) {
      if (
        node.parentElement?.closest(
          "a, code, pre, button, script, style, textarea",
        )
      )
        continue;
      const matches = scanScriptureReferences(node.data);
      if (!matches.length) continue;
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      for (const { start, end, label } of matches) {
        fragment.append(node.data.slice(cursor, start));
        const element = document.createElement("span");
        fragment.append(element);
        next.push({ element, label });
        cursor = end;
      }
      fragment.append(node.data.slice(cursor));
      node.replaceWith(fragment);
    }
    setTargets(next);
  }, [html]);
  return (
    <>
      <div ref={root} />
      {targets.map(({ element, label }, index) =>
        createPortal(<ScriptureInline label={label} />, element, String(index)),
      )}
    </>
  );
}
