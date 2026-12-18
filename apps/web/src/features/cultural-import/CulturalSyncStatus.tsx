import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Card, CardContent } from "@rodkisten/girassol/react";
import { culturalLibrary } from "./library";
import { flushCulturalSync } from "./sync";
import { pullCulturalLibrary } from "./pull";
import { fetchCulturalSummary } from "./remote-summary";
import { useQuery } from "@tanstack/react-query";

export function CulturalSyncStatus() {
  const counts = useLiveQuery(async () => {
    const [pending, synced] = await Promise.all([
      culturalLibrary.plays.where("syncState").equals("pending").count(),
      culturalLibrary.plays.where("syncState").equals("synced").count(),
    ]);
    return { pending, synced, total: pending + synced };
  });
  const remote = useQuery({
    queryKey: ["cultural-import", "remote-summary"],
    queryFn: () => fetchCulturalSummary(),
    staleTime: 15000,
    refetchInterval: 15000,
    retry: false,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function synchronize() {
    setBusy(true);
    setMessage("");
    try {
      await flushCulturalSync();
      if (!navigator.onLine) throw new Error("Offline");
      const pull = () => pullCulturalLibrary(() => true, undefined, (count) => {
        setMessage(`${count.toLocaleString("pt-BR")} registros recuperados nesta sessão…`);
      });
      if (navigator.locks)
        await navigator.locks.request("jardim-cloud-auto-cycle", pull);
      else await pull();
      const summary = await fetchCulturalSummary();
      await remote.refetch();
      const synced = await culturalLibrary.plays.where("syncState").equals("synced").count();
      const pending = await culturalLibrary.plays.where("syncState").equals("pending").count();
      setMessage(synced === summary.total && pending === 0
        ? "Recuperação concluída. Contagens local e remota conferem."
        : "Ciclo concluído, mas ainda há divergências entre dispositivo e nuvem.");
    } catch {
      setMessage(
        "Sincronização interrompida. Seus registros locais foram preservados.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <CardContent className="space-y-3">
        <h2 className="font-semibold">Biblioteca cultural</h2>
        {counts ? (
          <>
            <dl className="grid grid-cols-3 gap-2 text-sm">
              {(
                [
                  ["Salvos", counts.total],
                  ["Confirmados", counts.synced],
                  ["Pendentes", counts.pending],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-semibold tabular-nums">
                    {value.toLocaleString("pt-BR")}
                  </dd>
                </div>
              ))}
            </dl>
            <progress
              className="h-2 w-full accent-primary"
              aria-label="Registros sincronizados"
              max={counts.total || 1}
              value={counts.synced}
            />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Carregando biblioteca…
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {remote.isError ? "Contagem remota indisponível" : remote.data ? `${remote.data.total.toLocaleString("pt-BR")} registros na nuvem` : "Consultando nuvem…"}
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void synchronize()}
          className="rounded-md border px-3 py-2 text-sm disabled:opacity-50"
        >
          {busy ? "Sincronizando…" : "Sincronizar agora"}
        </button>
        <p className="text-xs text-muted-foreground">
          Envia registros pendentes e recupera histórico da nuvem.
        </p>
        {message && (
          <p role="status" className="text-sm">
            {message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
