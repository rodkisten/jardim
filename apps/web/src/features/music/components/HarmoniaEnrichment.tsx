import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "../../../components/ui/button";
import {
  musicDB,
  type LocalListening,
} from "../../../utils/music-insights-local";
import {
  acousticCandidates,
  enqueueAcousticTracks,
  retryFailedAcousticTracks,
  runAcousticBatch,
  setAcousticQueueEnabled,
} from "../../../utils/harmonia-enrichment";

export function HarmoniaEnrichment({
  rows,
}: {
  rows: readonly LocalListening[];
}) {
  const candidates = useMemo(() => acousticCandidates(rows), [rows]);
  const state = useLiveQuery(
    () => musicDB.acousticQueueState.get("reccobeats"),
    [],
  );
  const counts = useLiveQuery(async () => {
    const states = ["pending", "done", "missing", "failed"] as const;
    const counts = await Promise.all(
      states.map((s) => musicDB.acousticQueue.where("state").equals(s).count()),
    );
    return {
      pending: counts[0],
      done: counts[1],
      missing: counts[2],
      failed: counts[3],
    };
  }, []);
  const [error, setError] = useState("");
  const enabled = state?.enabled ?? false;
  useEffect(() => {
    if (!enabled) return;
    void enqueueAcousticTracks(candidates).catch(() =>
      setError("Falha ao preparar a fila local."),
    );
  }, [enabled, candidates]);
  useEffect(() => {
    if (!enabled) return;
    let running = false;
    const tick = async () => {
      if (
        running ||
        document.visibilityState !== "visible" ||
        !navigator.onLine
      )
        return;
      running = true;
      try {
        await runAcousticBatch();
      } catch {
        setError("Falha na fila local. Pause e retome para tentar novamente.");
      } finally {
        running = false;
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 5000);
    return () => window.clearInterval(timer);
  }, [enabled]);
  const action = async (callback: () => Promise<unknown>) => {
    setError("");
    try {
      await callback();
    } catch {
      setError("Não foi possível atualizar a fila.");
    }
  };
  const done =
    (counts?.done ?? 0) + (counts?.missing ?? 0) + (counts?.failed ?? 0);
  const total = done + (counts?.pending ?? 0);
  return (
    <section
      className="space-y-3 rounded-xl border border-border bg-background/40 p-3"
      aria-label="Enriquecimento acústico"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="font-semibold">Enriquecimento acústico</h4>
          <p className="text-xs text-muted-foreground">
            ReccoBeats · {candidates.length.toLocaleString("pt-BR")} faixas
            Spotify elegíveis
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant={enabled ? "outline" : "default"}
          disabled={!enabled && candidates.length === 0}
          onClick={() => void action(() => setAcousticQueueEnabled(!enabled))}
        >
          {enabled ? "Pausar" : "Ativar consulta"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Ao ativar, o Jardim envia somente IDs públicos das faixas ao ReccoBeats
        em lotes. A fila é local e retoma quando você voltar a esta tela. Pausar
        impede novos lotes; o atual pode terminar.
      </p>
      <progress
        className="h-2 w-full accent-primary"
        aria-label="Progresso da fila"
        value={done}
        max={Math.max(1, total)}
      />
      <p role="status" className="text-xs tabular-nums text-muted-foreground">
        {counts?.done ?? 0} com dados · {counts?.missing ?? 0} sem dados ·{" "}
        {counts?.pending ?? 0} pendentes · {counts?.failed ?? 0} falhas
      </p>
      {state?.notice === "retry" && (
        <p className="text-xs text-muted-foreground">
          Aguardando limite do provedor ou nova tentativa. Progresso preservado.
        </p>
      )}
      {state?.notice === "blocked" && (
        <p role="alert" className="text-sm">
          O provedor recusou a consulta. Fila pausada.
        </p>
      )}
      {state?.notice === "session" && (
        <p role="alert" className="text-sm">
          Sessão expirada. Entre novamente no Jardim para retomar.
        </p>
      )}
      {!!counts?.failed && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!enabled}
          onClick={() => void action(retryFailedAcousticTracks)}
        >
          Recolocar falhas na fila
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <a
        className="text-xs text-muted-foreground underline"
        href="https://reccobeats.com/docs/documentation/terms-of-service"
        target="_blank"
        rel="noreferrer"
      >
        Termos do provedor
      </a>
    </section>
  );
}
