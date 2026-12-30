import { isPreview } from "../utils/preview";
import { Link } from "@tanstack/react-router";
import { Check, RefreshCw } from "lucide-react";
import { Button, cn } from "@rodkisten/girassol/react";
import { useSync } from "../hooks/useSync";
export function SyncStatus({ compact = false }: { compact?: boolean } = {}) {
  const { status, pending, conflicts, busy, syncNow, queues } = useSync();
  if (isPreview)
    return (
      <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
        <span className="size-2 rounded-full bg-primary" />
        Preview · memórias neste dispositivo
      </div>
    );
  const settled =
    status === "Tudo sincronizado" && !busy && pending === 0 && conflicts === 0;
  if (settled)
    return (
      <div className="mb-1 flex justify-end">
        <button
          type="button"
          onClick={syncNow}
          aria-label="Tudo sincronizado. Sincronizar agora"
          className="flex min-h-7 items-center gap-1 rounded-md px-2 text-[10px] text-muted-foreground"
        >
          <Check className="size-3" aria-hidden="true" /> Sincronizado
        </button>
      </div>
    );
  const content = (
    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span role="status">
        {status}
        {pending > 0 ? " · " + pending + " pendente(s)" : ""}
      </span>
      {pending > 0 && (
        <details className="basis-full text-xs text-muted-foreground">
          <summary className="cursor-pointer">Detalhes da fila</summary>
          <dl className="mt-2 grid grid-cols-2 gap-1">
            {(
              [
                ["Fila de envio", queues.outbox],
                ["Alterações", queues.mutations],
                ["Anexos", queues.attachments],
                ["Cápsulas", queues.capsules],
              ] as const
            ).map(([label, count]) => (
              <div key={label} className="flex justify-between gap-2">
                <dt>{label}</dt>
                <dd className="tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2">
            Seus dados locais não serão apagados ao tentar novamente.
          </p>
        </details>
      )}
      {conflicts > 0 && (
        <Link className="text-primary underline" to="/conflicts">
          {conflicts} conflito(s)
        </Link>
      )}
      <Button
        className="ml-auto"
        variant="ghost"
        size="icon"
        disabled={busy}
        aria-label="Sincronizar agora"
        onClick={syncNow}
      >
        <RefreshCw
          className={cn("size-4", busy && "motion-safe:animate-spin")}
        />
      </Button>
    </div>
  );
  return compact ? <details className="text-xs text-muted-foreground"><summary className="min-h-11 cursor-pointer py-3">Sincronização do Jardim{busy ? " · em andamento" : status.startsWith("Não foi possível") || status.includes("sem espaço") ? " · atenção" : ""}</summary>{content}</details> : content;
}
