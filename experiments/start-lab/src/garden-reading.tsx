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
  return <article className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-7">{computeGardenParts(source).map((part, i) =>
    part.type === "html"
      ? <div key={i} className="jardim-editorial-text space-y-4 leading-relaxed [&_h2]:font-serif [&_h2]:text-2xl [&_p]:text-sm [&_p]:leading-7 [&_table]:w-full [&_table]:text-sm [&_th]:text-left [&_th]:text-muted-foreground [&_td]:border-t [&_td]:border-border [&_td]:py-3 [&_.jardim-table-scroll]:overflow-x-auto" dangerouslySetInnerHTML={{ __html: part.html }} />
      : <section key={i} data-garden-part={part.type} className="rounded-xl border border-border bg-muted/30 p-4"><p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">{part.type} · diagnóstico</p><pre className="overflow-x-auto whitespace-pre-wrap break-all text-xs">{part.source}</pre></section>
  )}</article>;
}
