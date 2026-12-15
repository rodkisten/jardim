import { computeGardenParts } from "../../../apps/web/src/utils/markdown-core";
const source = [
  "## Alexandria via TanStack Start",
  "",
  "Leitura **sintética** processada pelo motor real do Jardim.",
  "",
  "| Frente | Estado |",
  "| --- | --- |",
  "| Markdown | Server |",
  "",
  "<script>alert('unsafe')</script>",
  "",
  "[unsafe](javascript:alert%281%29)",
  "",
  "```garden",
  '{"id":"lab-widget","type":"metrics"}',
  "```",
].join("\n");
export function GardenReading() {
  return <article>{computeGardenParts(source).map((part, i) =>
    part.type === "html"
      ? <div key={i} className="jardim-editorial-text" dangerouslySetInnerHTML={{ __html: part.html }} />
      : <pre key={i} data-garden-part={part.type}>{part.source}</pre>
  )}</article>;
}
