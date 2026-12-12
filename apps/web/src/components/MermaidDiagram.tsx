import { useEffect, useState } from "react";
import {
  Copy,
  Download,
  GitBranch,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";

let renderQueue = Promise.resolve();

export function MermaidDiagram({ source }: { source: string }) {
  const [svg, setSvg] = useState("");
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSvg("");
    setFailed(source.length > 12000);
    setCopied(false);
    if (source.length > 12000) return;
    renderQueue = renderQueue
      .then(async () => {
        if (cancelled) return;
        const { default: mermaid } = await import("mermaid");
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          maxTextSize: 12000,
          maxEdges: 100,
          suppressErrorRendering: true,
          fontFamily: "Inter, system-ui, sans-serif",
          themeVariables: {
            darkMode: true,
            background: "#17191e",
            primaryColor: "#292e3a",
            primaryTextColor: "#edf0f6",
            primaryBorderColor: "#626e88",
            secondaryColor: "#253b36",
            tertiaryColor: "#352d45",
            lineColor: "#8995ac",
            edgeLabelBackground: "#20242d",
            clusterBkg: "#20242d",
            clusterBorder: "#454d60",
            fontSize: "14px",
          },
          flowchart: {
            htmlLabels: false,
            curve: "basis",
            nodeSpacing: 36,
            rankSpacing: 48,
          },
          themeCSS:
            ".node rect { rx: 10px; ry: 10px; } .flowchart-link { stroke-width: 1.5px; }",
        });
        const result = await mermaid.render(
          "jardim-" + crypto.randomUUID(),
          source,
        );
        if (!cancelled) setSvg(result.svg);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [source]);

  function downloadSvg() {
    if (!svg) return;
    const url = URL.createObjectURL(
      new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "jardim-diagram.svg";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copySource() {
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <GitBranch size={14} /> Mermaid
        </span>
        <div className="flex items-center gap-1 text-muted-foreground">
          <button
            type="button"
            aria-label="Diminuir zoom"
            className="rounded-md p-2 hover:bg-muted"
            disabled={zoom <= 50}
            onClick={() => setZoom((v) => Math.max(50, v - 25))}
          >
            <Minus size={14} />
          </button>
          <span className="text-xs tabular-nums">{zoom}%</span>
          <button
            type="button"
            aria-label="Aumentar zoom"
            className="rounded-md p-2 hover:bg-muted"
            disabled={zoom >= 300}
            onClick={() => setZoom((v) => Math.min(300, v + 25))}
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            aria-label="Restaurar zoom"
            className="rounded-md p-2 hover:bg-muted"
            onClick={() => setZoom(100)}
          >
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            aria-label="Copiar código Mermaid"
            className="rounded-md p-2 hover:bg-muted"
            onClick={() => void copySource()}
          >
            <Copy size={14} />
          </button>
          <button
            type="button"
            aria-label="Baixar diagrama SVG"
            title="Baixar SVG"
            className="rounded-md p-2 hover:bg-muted disabled:opacity-40"
            disabled={!svg}
            onClick={downloadSvg}
          >
            <Download size={14} />
          </button>
          {copied && (
            <span role="status" className="text-xs">
              Copiado
            </span>
          )}
        </div>
      </header>
      <div
        className="overflow-auto overscroll-contain bg-[#17191e] p-4"
        style={{
          backgroundImage: "radial-gradient(#343946 0.7px, transparent 0.7px)",
          backgroundSize: "16px 16px",
        }}
      >
        {svg ? (
          <img
            alt="Diagrama Mermaid"
            className="mx-auto block max-w-none"
            style={{ width: zoom + "%" }}
            src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)}
          />
        ) : (
          <p role="status" className="py-8 text-center text-sm text-slate-300">
            {failed
              ? "Não foi possível renderizar o diagrama. Confira o código fonte."
              : "Renderizando diagrama…"}
          </p>
        )}
      </div>
      <details className="border-t border-border px-3 py-2">
        <summary className="cursor-pointer text-xs text-muted-foreground">
          Código fonte
        </summary>
        <pre className="overflow-auto text-xs">{source}</pre>
      </details>
    </section>
  );
}
