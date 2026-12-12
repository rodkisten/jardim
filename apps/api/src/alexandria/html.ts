import { decodeHTML } from "entities";
import { normalizeBlocks, type SourceBlock } from "./normalize";

const BLOCKS = "h1,h2,h3,h4,h5,h6,p,li,blockquote,pre";
const EXCLUDED = "script,style,nav,footer,aside,template,noscript,iframe,form";

/** Collect text once, flushing at semantic boundaries even without explicit end tags. */
export function createBlockCollector() {
  const blocks: SourceBlock[] = [];
  const scopes: symbol[] = [];
  let current: { text: string; tag: string; owner?: symbol } | undefined;
  let heading = "";
  let section = 0;
  function flush() {
    if (!current) return;
    const { text: raw, tag } = current;
    current = undefined;
    const text = decodeHTML(raw)
      .replace(/\u00a0/g, " ")
      .trim();
    if (!text) return;
    if (/^h[1-6]$/.test(tag)) {
      heading = text;
      section = 0;
    }
    section += 1;
    blocks.push({
      text,
      reference: heading
        ? heading.slice(0, 220) + " · " + section
        : String(blocks.length + 1),
    });
  }
  return {
    start(tag: string) {
      flush();
      const owner = Symbol(tag);
      scopes.push(owner);
      current = { text: "", tag, owner };
      return () => {
        if (current?.owner === owner) flush();
        const index = scopes.lastIndexOf(owner);
        if (index !== -1) scopes.splice(index, 1);
      };
    },
    text(value: string) {
      if (current) current.text += value;
      else if (value.trim())
        current = { text: value, tag: "p", owner: scopes.at(-1) };
    },
    finish() {
      flush();
      return normalizeBlocks(blocks);
    },
  };
}

/** Extract semantic blocks with the Workers streaming HTML parser. */
export async function parseHtml(html: string, root = "body") {
  const collector = createBlockCollector();
  const rewriter = new HTMLRewriter()
    .on(EXCLUDED, {
      element(element) {
        element.remove();
      },
    })
    .on(root + " br", {
      element() {
        collector.text("\n");
      },
    })
    .on(
      BLOCKS.split(",")
        .map((tag) => root + " " + tag)
        .join(","),
      {
        element(element) {
          const end = collector.start(element.tagName);
          element.onEndTag(end);
        },
        text(chunk) {
          collector.text(chunk.text);
        },
      },
    );
  await rewriter
    .transform(
      new Response(html, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      }),
    )
    .arrayBuffer();
  return collector.finish();
}
