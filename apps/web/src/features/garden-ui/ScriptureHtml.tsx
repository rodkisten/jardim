import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { scanScriptureReferences } from "../faith/pages/scripture-scanner";
import { ScriptureInline } from "./ScriptureInline";

import { GitHubWidget } from "./GitHubWidget";
import { parseGitHubReference } from "./github-reference";

type Target = { element: HTMLElement; label: string; github?: { kind: "commit" | "pull" | "repository"; url: string } };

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
    for (const anchor of container.querySelectorAll<HTMLAnchorElement>("a[href]")) {
      if (anchor.closest("code, pre") || anchor.querySelector("img")) continue;
      const reference = parseGitHubReference(anchor.getAttribute("href") ?? "");
      if (!reference || (reference.kind !== "commit" && reference.kind !== "pull" && reference.kind !== "repository")) continue;
      const label = anchor.textContent?.trim();
      if (!label) continue;
      const element = document.createElement("span");
      anchor.replaceWith(element);
      next.push({ element, label, github: { kind: reference.kind, url: reference.url } });
    }
    for (const item of container.querySelectorAll("li")) {
      if (item.querySelector(":scope > input[type=checkbox], :scope > p > input[type=checkbox]")) {
        item.classList.add("list-none");
      }
    }
    setTargets(next);
  }, [html]);
  return (
    <>
      <div ref={root} />
      {targets.map(({ element, label, github }, index) =>
        createPortal(github ? <GitHubWidget label={label} block={{ version: 1, id: `github-link-${index}`, type: "github", ...github }} /> : <ScriptureInline label={label} />, element, String(index)),
      )}
    </>
  );
}
