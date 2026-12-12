import { useEffect, useState } from "react";
import { Card, CardContent } from "@rodkisten/girassol/react";

type Stats = Record<
  | "hits"
  | "misses"
  | "coalesced"
  | "avoidedBytes"
  | "evictions"
  | "errors"
  | "entries"
  | "bytes"
  | "budget",
  number
>;

function readStats(): Promise<Stats> {
  return new Promise((resolve, reject) => {
    const worker = navigator.serviceWorker?.controller;
    if (!worker)
      return reject(new Error("Service Worker ainda não está ativo."));
    const channel = new MessageChannel();
    const finish = () => {
      clearTimeout(timer);
      channel.port1.close();
    };
    const timer = setTimeout(() => {
      finish();
      reject(new Error("Diagnóstico indisponível. Atualize o Jardim."));
    }, 4000);
    channel.port1.onmessage = ({ data }) => {
      finish();
      if (data?.stats) resolve(data.stats);
      else reject(new Error("Cache indisponível."));
    };
    try {
      worker.postMessage({ type: "ASSET_CACHE_STATS" }, [channel.port2]);
    } catch (error) {
      finish();
      reject(error);
    }
  });
}

const mib = (bytes: number) =>
  (bytes / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) +
  " MiB";

export function CacheDashboard() {
  const [stats, setStats] = useState<Stats>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      setStats(await readStats());
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Diagnóstico indisponível.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void refresh();
  }, []);
  const requests = stats ? stats.hits + stats.misses + stats.coalesced : 0;
  const values = stats
    ? [
        [
          "Cache hit rate",
          requests ? ((100 * stats.hits) / requests).toFixed(1) + "%" : "—",
        ],
        ["Tráfego evitado", mib(stats.avoidedBytes)],
        ["Cache hits", stats.hits],
        ["Cache misses", stats.misses],
        ["Deduplicadas", stats.coalesced],
        ["Erros", stats.errors],
        ["Evicções", stats.evictions],
        ["Assets", stats.entries],
      ]
    : [];
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Cache de imagens</h2>
          <button
            type="button"
            disabled={loading}
            onClick={() => void refresh()}
            className="rounded-md border px-3 py-1 text-xs disabled:opacity-50"
          >
            Atualizar
          </button>
        </div>
        {error && (
          <p role="status" className="text-sm text-muted-foreground">
            {error}
          </p>
        )}
        {loading && (
          <p role="status" className="text-xs text-muted-foreground">
            Consultando cache…
          </p>
        )}
        {stats && (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {values.map(([label, value]) => (
                <div key={label} className="rounded-lg bg-muted p-2">
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted-foreground">
              {mib(stats.bytes)} / {mib(stats.budget)}
            </p>
            <progress
              aria-label="Ocupação do cache"
              className="h-2 w-full"
              max={Math.max(1, stats.budget)}
              value={Math.min(stats.bytes, Math.max(1, stats.budget))}
            />
            <p className="text-xs text-muted-foreground">
              Contadores da sessão atual do Service Worker. Dados locais.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
