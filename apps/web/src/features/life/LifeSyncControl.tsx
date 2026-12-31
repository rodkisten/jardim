import { useMutation, useQuery } from "@tanstack/react-query";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { syncLife } from "./life-sync";
import { lifeDB } from "./store";
import { syncStatus } from "../../utils/cloud-sync-orchestrator";
import { setLifeAutoSync, useLifeAutoSyncConsent } from "./life-auto-sync";

export function LifeSyncControl({ compact = false }: { compact?: boolean }) {
  const consent = useLifeAutoSyncConsent();
  const sync = useMutation({ mutationFn: () => syncLife() });
  const status = useQuery({ queryKey: ["life", "remote-readiness"], queryFn: syncStatus, retry: false, refetchInterval: 60000 });
  const pending = useLiveQuery(() => lifeDB().intents.count().catch(() => undefined), []);
  return (
    <section className="min-w-0 space-y-2 rounded-xl border border-border/60 bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium">{status.data?.ready ? "Banco remoto disponível" : status.isPending ? "Verificando banco remoto…" : "Banco remoto indisponível"}</p>
          <p className="text-xs text-muted-foreground">{pending === undefined ? "Consultando fila local…" : pending + " operação(ões) LIFE na fila"} · {consent ? "Automática autorizada" : "Manual"}</p>
        </div>
        <Button type="button" variant="outline" className="min-h-11" disabled={sync.isPending} onClick={() => sync.mutate()}>
          {sync.isPending ? "Sincronizando…" : "Sincronizar LIFE"}
        </Button>
      </div>
      {!compact && <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" className="size-5 shrink-0" checked={consent} onChange={(event) => setLifeAutoSync(event.target.checked)} />
        Autorizo sincronizar automaticamente todos os registros e mídias LIFE enquanto estiver nesta área.
      </label>}
      {!compact && <p className="text-xs text-muted-foreground">Desativar interrompe novos envios automáticos; requisições já iniciadas podem terminar. Não remove registros do banco remoto.</p>}
      {sync.isError && <p role="alert" className="text-sm">Sincronização incompleta. Dados locais preservados.</p>}
      {sync.data && <p role="status" className="text-sm">{sync.data.pending} na fila · {sync.data.conflicts} conflitos · {sync.data.incomplete} incompletas.</p>}
    </section>
  );
}
