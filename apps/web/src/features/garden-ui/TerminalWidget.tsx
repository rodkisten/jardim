import { useState } from "react";
import type { GardenBlock } from "./schema";

const levelClasses = {
  info: "text-muted-foreground",
  success: "text-emerald-500",
  warning: "text-orange-500",
  error: "text-red-500",
};

export function TerminalWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "terminal" }>;
}) {
  const [filter, setFilter] = useState<"all" | "error">("all");
  const [status, setStatus] = useState("");
  const lines = block.lines.filter(
    (line) => filter === "all" || line.level === filter,
  );
  async function copyLogs() {
    try {
      await navigator.clipboard.writeText(
        lines
          .map((line) => "[" + line.level.toUpperCase() + "] " + line.message)
          .join("\n"),
      );
      setStatus("Copiado");
    } catch {
      setStatus("Falha ao copiar");
    }
  }
  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-background">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3 text-xs">
        <h3 className="font-medium">{block.title}</h3>
        <div className="flex gap-3">
          <button
            type="button"
            aria-pressed={filter === "error"}
            onClick={() => setFilter(filter === "all" ? "error" : "all")}
          >
            {filter === "all" ? "Só erros" : "Todos"}
          </button>
          <button type="button" onClick={() => void copyLogs()}>
            Copiar
          </button>
        </div>
      </header>
      <div className="max-h-72 overflow-auto p-3 font-mono text-xs leading-relaxed">
        {lines.map((line, index) => (
          <div key={index} className="flex gap-2">
            <span className={levelClasses[line.level]}>
              [{line.level.toUpperCase()}]
            </span>
            <span className="min-w-0 whitespace-pre-wrap break-words">
              {line.message}
            </span>
          </div>
        ))}
        {!lines.length && <p className="text-muted-foreground">Nenhum log.</p>}
      </div>
      <footer className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
        {lines.length} linhas <span role="status">{status}</span>
      </footer>
    </section>
  );
}
