import { useState } from "react";
import type { OverviewComponent } from "./types";
import { filterLogs } from "./filters";
export function OverviewLogs({
  component: c,
}: {
  component: Extract<OverviewComponent, { type: "log-viewer" }>;
}) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("all");
  const rows = filterLogs(c.events, query, level);
  const levels = Array.from(
    new Set(
      c.events.flatMap((e) => (typeof e.level === "string" ? [e.level] : [])),
    ),
  );
  return (
    <div className="space-y-2">
      <input
        aria-label="Buscar logs"
        placeholder="Buscar logs"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="w-full rounded-md border border-border bg-background p-2 text-base"
      />
      <select
        aria-label="Nível dos logs"
        value={level}
        onChange={(e) => setLevel(e.target.value)}
        className="w-full rounded-md border border-border bg-background p-2 text-base"
      >
        <option value="all">Todos os níveis</option>
        {levels.map((l) => (
          <option key={l} value={l}>
            {l}
          </option>
        ))}
      </select>
      <p className="text-xs text-muted-foreground">
        {rows.length} de {c.events.length} eventos
        {c.truncated ? " · Logs truncados" : ""}
      </p>
      <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-all text-xs">
        {rows.map((e, i) => (
          <span
            key={i}
            className={
              e.level === "error"
                ? "text-red-500"
                : e.level === "warning"
                  ? "text-amber-500"
                  : e.level === "success"
                    ? "text-emerald-500"
                    : "text-foreground"
            }
          >
            {String(e.text ?? "").replace(/\n?$/, "\n")}
          </span>
        ))}
      </pre>
    </div>
  );
}
