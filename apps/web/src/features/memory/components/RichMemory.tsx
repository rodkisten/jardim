import { useMemo } from "react";
import type { Memory } from "@rodkisten/jardim-contracts";
import {
  gardenMarkdownParts,
  hasGardenMarkdown,
  renderMarkdown,
} from "../../../utils/markdown-engine";
import { HashtagText } from "../../../components/Hashtag";
import { LinkPreviews } from "../../../components/LinkPreviews";
import { attrs, nodes } from "../lib/rich-node-utils";
import { RichNode } from "./RichNode";
import "../../../components/rich-content.css";
import { GardenMarkdown, GardenScope } from "../../garden-ui/GardenMarkdown";
import { GardenTimelinePreview } from "../../garden-ui/GardenTimelinePreview";
function visibleNodes(memory: Memory, preview: boolean) {
  const content = nodes(memory.richDocument?.content);
  const first = content[0];
  if (
    first?.type === "heading" &&
    attrs(first).level === 1 &&
    memory.title &&
    nodes(first.content)
      .map((node) => (typeof node.text === "string" ? node.text : ""))
      .join("")
      .trim() === memory.title
  )
    content.shift();
  return preview
    ? content
        .filter(
          (node) => node.type !== "paragraph" || nodes(node.content).length > 0,
        )
        .slice(0, 3)
    : content;
}

export function RichMemory({
  memory,
  preview = false,
  compactSpotify = false,
}: {
  memory: Memory;
  preview?: boolean;
  compactSpotify?: boolean;
}) {
  const source = useMemo(() => {
    const body = memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, "").trim();
    if (preview || (memory.richDocument && !hasGardenMarkdown(body)))
      return body;
    const heading = /^#\s+([^\n]+)\r?\n/.exec(body);
    if (!heading) return body;
    const normalize = (value: string) =>
      value
        .trim()
        .replace(/\s+[—–-]\s+\d{2}\/\d{2}\/\d{4}$/, "")
        .normalize("NFC")
        .toLocaleLowerCase("pt-BR");
    return normalize(heading[1] ?? "") === normalize(memory.title)
      ? body.slice(heading[0].length).trimStart()
      : body;
  }, [memory.body, memory.title, memory.richDocument, preview]);
  const oracleMarkdown =
    !memory.richDocument &&
    memory.tags.includes("oráculo") &&
    memory.tags.includes("ia");
  const gardenMarkdown = useMemo(
    () =>
      hasGardenMarkdown(memory.body) ||
      (!memory.richDocument && memory.tags.includes("automatizado")) ||
      (!memory.richDocument &&
        gardenMarkdownParts(memory.body).some((part) => part.type !== "html")),
    [memory.richDocument, memory.body, memory.tags],
  );
  const safeHtml = useMemo(
    () => (oracleMarkdown ? renderMarkdown(source) : ""),
    [oracleMarkdown, source],
  );
  return (
    <GardenScope.Provider value={preview ? undefined : memory.id}>
      <div
        className={
          "jardim-rich-content prose max-w-none min-w-0 break-words" +
          (preview ? " jardim-memory-preview" : "")
        }
      >
        {gardenMarkdown ? (
          preview ? (
            <GardenTimelinePreview source={source} scope={memory.id} />
          ) : (
            <GardenMarkdown source={source} scope={memory.id} />
          )
        ) : oracleMarkdown ? (
          <div
            className="oracle-prose"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        ) : memory.richDocument ? (
          visibleNodes(memory, preview).map((node, i) => (
            <RichNode
              key={i}
              node={node}
              preview={preview}
              compactSpotify={compactSpotify}
            />
          ))
        ) : (
          <p>
            <HashtagText
              text={memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, "").trim()}
            />
          </p>
        )}
        {!memory.richDocument && !gardenMarkdown && (
          <LinkPreviews text={memory.body} />
        )}
      </div>
    </GardenScope.Provider>
  );
}
