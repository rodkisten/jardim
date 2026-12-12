import { DisplayDate } from "../../../components/DisplayDate";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { musicDB } from "../../../utils/music-insights-local";
import { z } from "zod";

const providers = [
  {
    id: "spotify",
    name: "Spotify",
    description: "Histórico recente e metadados",
  },
  { id: "lastfm", name: "Last.fm", description: "Histórico de scrobbles" },
  {
    id: "musicbrainz",
    name: "MusicBrainz",
    description: "Identidade e metadados por ISRC",
  },
  {
    id: "essentia",
    name: "Essentia",
    description: "Análise acústica local planejada",
  },
] as const;
const statusSchema = z.object({
  spotify: z.object({ configured: z.boolean(), connected: z.boolean() }),
  lastfm: z.object({ configured: z.boolean() }).optional(),
});
export function MusicProviderCenter({
  busy,
  sync,
}: {
  busy: boolean;
  sync: (
    provider: "spotify" | "lastfm",
    mode: "recent" | "backfill",
  ) => Promise<void>;
}) {
  const { provider } = useSearch({ from: "/insights" });
  const navigate = useNavigate({ from: "/insights" });
  const checkpoints = useLiveQuery(() => musicDB.syncCheckpoints.toArray(), []);
  const status = useQuery({
    queryKey: ["music-provider-status"],
    queryFn: async () => {
      const response = await fetchProtocol("/v2/integrations");
      if (!response.ok) throw Error("Integrações indisponíveis");
      return statusSchema.parse(await response.json());
    },
    staleTime: 30000,
    retry: false,
  });
  return (
    <section className="space-y-3 rounded-xl border border-border p-3">
      <div>
        <h3 className="font-medium">Conexões musicais</h3>
        <p className="text-xs text-muted-foreground">
          Providers, histórico e sincronização
        </p>
      </div>
      {providers.map((item) => {
        const selected = provider === item.id;
        const checkpoint = checkpoints?.find((row) => row.provider === item.id);
        const historyProvider =
          item.id === "spotify" || item.id === "lastfm" ? item.id : undefined;
        const ready =
          item.id === "spotify"
            ? status.data?.spotify.connected
            : item.id === "lastfm"
              ? status.data?.lastfm?.configured
              : undefined;
        const label =
          item.id === "essentia"
            ? "Planejado"
            : item.id === "musicbrainz"
              ? "Disponível"
              : status.isPending
                ? "Consultando"
                : status.isError
                  ? "Status indisponível"
                  : ready
                    ? "Configurado"
                    : "Não conectado";
        return (
          <div key={item.id} className="rounded-lg border border-border">
            <button
              type="button"
              aria-expanded={selected}
              className="flex w-full items-center justify-between gap-2 p-3 text-left"
              onClick={() =>
                void navigate({
                  search: (old) => ({
                    ...old,
                    tab: "music",
                    provider: selected ? undefined : item.id,
                  }),
                })
              }
            >
              <span>
                <span className="block text-sm font-medium">{item.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {item.description}
                </span>
              </span>
              <span className="text-xs text-muted-foreground">{label}</span>
            </button>
            {selected && (
              <div className="space-y-2 border-t border-border p-3 text-xs text-muted-foreground">
                {historyProvider ? (
                  <>
                    <p>
                      Última sincronização:{" "}
                      {checkpoint?.lastRecentAt ? (
                        <DisplayDate value={checkpoint.lastRecentAt} />
                      ) : (
                        "Ainda não realizada"
                      )}
                    </p>
                    <p>
                      Histórico:{" "}
                      {checkpoint?.complete
                        ? "Disponível concluído"
                        : checkpoint?.cursor
                          ? "Retomada disponível"
                          : "Não iniciado"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy || !ready}
                        onClick={() => void sync(historyProvider, "recent")}
                      >
                        Sincronizar recentes
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy || !ready || checkpoint?.complete}
                        onClick={() => void sync(historyProvider, "backfill")}
                      >
                        Continuar histórico
                      </Button>
                    </div>
                    {!ready && (
                      <p>
                        Configure a conexão nas integrações antes de
                        sincronizar.
                      </p>
                    )}
                  </>
                ) : (
                  <p>
                    {item.description}.{" "}
                    {item.id === "essentia"
                      ? "Ainda não implementado."
                      : "Usado no enriquecimento cultural."}
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
      {status.isError && (
        <Button
          type="button"
          variant="outline"
          onClick={() => void status.refetch()}
        >
          Atualizar conexões
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        Spotify e Last.fm ainda podem conter escutas sobrepostas.
      </p>
    </section>
  );
}
