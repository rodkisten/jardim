import { DisplayDate } from "../../../components/DisplayDate";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import type { CaptureLog } from "../lib/types";
import { labels } from "../lib/formatting";

export function RecentCaptures({ logs }: { logs: CaptureLog[] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? logs : logs.slice(0, 6);
  return (
    <section className="space-y-3" aria-label="Logs das últimas capturas">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="jardim-eyebrow text-primary">Diagnóstico de ingestão</p>
          <h2 className="jardim-editorial mt-1 text-xl">Últimas capturas</h2>
        </div>
        <Badge variant="outline">{logs.length} registros recentes</Badge>
      </div>
      {logs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
          Ainda não há logs de captura nesta versão.
        </p>
      ) : (
        <div className="space-y-2">
          {visible.map((log) => (
            <div
              key={log.id}
              className="flex items-start gap-3 rounded-xl border border-border/70 bg-card p-3"
            >
              <span
                className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${
                  log.status === "accepted"
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                }`}
              >
                {log.status === "accepted" ? (
                  <Check className="size-4" />
                ) : (
                  <Copy className="size-4" />
                )}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      log.status === "accepted" ? "secondary" : "outline"
                    }
                  >
                    {log.status === "accepted" ? "Recebido" : "Duplicado"}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">
                    <DisplayDate value={log.receivedAt} />
                  </span>
                </div>
                <p className="line-clamp-2 text-xs font-medium">
                  {log.detail || labels[log.source]}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {log.device || "Dispositivo sem nome"} ·{" "}
                  {log.product || labels[log.source]}
                </p>
                <details>
                  <summary className="cursor-pointer text-[11px] text-primary">
                    Inspecionar log
                  </summary>
                  <pre className="mt-2 max-h-44 overflow-auto rounded-lg bg-muted p-2 text-[11px] whitespace-pre-wrap break-all">
                    {JSON.stringify(log, null, 2)}
                  </pre>
                </details>
              </div>
            </div>
          ))}
        </div>
      )}
      {logs.length > 6 && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Mostrar menos" : "Ver mais logs"}
        </Button>
      )}
    </section>
  );
}
