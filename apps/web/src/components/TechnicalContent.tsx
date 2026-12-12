import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { MermaidDiagram } from "./MermaidDiagram";
export function TechnicalContent({
  language,
  source,
}: {
  language: string;
  source: string;
}) {
  const [output, setOutput] = useState<ReactNode>(null);
  useEffect(() => {
    let cancelled = false;
    setOutput(null);
    if (source.length > 12000) return;
    if (language === "math" || language === "latex") {
      void Promise.all([import("katex"), import("katex/dist/katex.min.css")])
        .then(([k]) => {
          if (!cancelled)
            setOutput(
              <div
                className="overflow-x-auto"
                dangerouslySetInnerHTML={{
                  __html: k.default.renderToString(source, {
                    displayMode: true,
                    trust: false,
                    throwOnError: false,
                    maxExpand: 200,
                    maxSize: 10,
                  }),
                }}
              />,
            );
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [language, source]);
  if (language === "mermaid") return <MermaidDiagram source={source} />;
  return (
    <div className="space-y-2 rounded-lg border border-border p-3">
      {output ?? (
        <p className="text-xs text-muted-foreground">
          Prévia indisponível ou carregando.
        </p>
      )}
      <details>
        <summary className="text-xs">Código fonte</summary>
        <pre className="overflow-auto text-xs">{source}</pre>
      </details>
    </div>
  );
}
