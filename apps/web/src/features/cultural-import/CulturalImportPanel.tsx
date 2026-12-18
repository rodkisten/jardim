import { useQuery } from "@tanstack/react-query";
import { fetchCulturalSummary } from "./remote-summary";
import { DisplayDate } from "../../components/DisplayDate";
import { useEffect, useRef, useState } from "react";
import { stageArchive, type ImportProgress } from "./controller";
import { culturalStaging, discardSession, type StagedPlay } from "./staging";

export function CulturalImportPanel({
  onReady,
}: {
  onReady: (sessionId: string) => void;
}) {
  const remote = useQuery({
    queryKey: ["cultural-import", "remote-summary"],
    queryFn: ({ signal }) => fetchCulturalSummary(signal),
    staleTime: 15000,
    refetchOnWindowFocus: true,
    refetchInterval: 15000,
    retry: false,
  });
  const [file, setFile] = useState<File>();
  const [progress, setProgress] = useState<ImportProgress>();
  const [profiles, setProfiles] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [session, setSession] = useState<string>();
  const [preview, setPreview] = useState<StagedPlay[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  async function prepare() {
    if (!file || busy) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError("");
    setProgress(undefined);
    try {
      if (session) await discardSession(session);
      setSession(undefined);
      setPreview([]);
      const id = await stageArchive(file, {
        profiles: selected,
        signal: controller.signal,
        onProgress: setProgress,
      });
      setSession(id);
      setProfiles((await culturalStaging.sessions.get(id)) ? [] : []);
      const records = await culturalStaging.plays
        .where("sessionId")
        .equals(id)
        .limit(10)
        .toArray();
      setPreview(records);
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(
          cause instanceof Error ? cause.message : "Falha na importação",
        );
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  const available = progress?.profiles.length ? progress.profiles : profiles;
  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-4 text-card-foreground">
      <header>
        <h2 className="text-lg font-semibold">Importar histórico cultural</h2>
        <p className="text-sm text-muted-foreground">
          Spotify ou Netflix. O arquivo é processado neste dispositivo; ao confirmar, os registros são enviados à sua biblioteca na nuvem. Sem conexão, ficam na fila local.
        </p>
      </header>
      <div className="rounded-lg border border-border p-3 text-sm" aria-live="polite">
        <p className="font-medium">Biblioteca na nuvem</p>
        {remote.isError ? (
          <p className="text-muted-foreground">Contagem remota indisponível.</p>
        ) : remote.data ? (
          <div className="mt-2 grid grid-cols-3 gap-2 tabular-nums">
            {([["Spotify", remote.data.spotify], ["Netflix", remote.data.netflix], ["Total", remote.data.total]] as const).map(([label, count]) => (
              <div key={label}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-lg font-semibold">{count.toLocaleString("pt-BR")}</p>
              </div>
            ))}
          </div>
        ) : <p className="text-muted-foreground">Consultando a nuvem…</p>}
      </div>
      <label className="block text-sm font-medium">
        Arquivo ZIP
        <input
          className="mt-2 block w-full text-sm"
          type="file"
          accept=".zip,application/zip"
          disabled={busy}
          onChange={(event) => {
            setFile(event.target.files?.[0]);
            setSelected([]);
            setProfiles([]);
            setProgress(undefined);
            setPreview([]);
            if (session) {
              void discardSession(session).catch(() =>
                setError("Não foi possível descartar a sessão anterior"),
              );
              setSession(undefined);
            }
          }}
        />
      </label>
      {available.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Perfis Netflix</legend>
          {available.map((profile) => (
            <label key={profile} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                disabled={busy}
                checked={selected.includes(profile)}
                onChange={(event) => {
                  setSelected((current) =>
                    event.target.checked
                      ? [...current, profile]
                      : current.filter((value) => value !== profile),
                  );
                  setProfiles(available);
                  setSession(undefined);
                  setPreview([]);
                  if (session)
                    void discardSession(session).catch(() =>
                      setError("Falha ao descartar sessão"),
                    );
                }}
              />
              {profile}
            </label>
          ))}
        </fieldset>
      )}
      {progress && (
        <div aria-live="polite" className="space-y-1 text-sm">
          <progress
            className="w-full"
            value={progress.completed}
            max={progress.entries}
          />
          <p>
            {progress.completed}/{progress.entries} arquivos ·{" "}
            {progress.staged.toLocaleString("pt-BR")} registros preparados
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {preview.length > 0 && (
        <ul className="divide-y divide-border text-sm">
          {preview.map((play) => (
            <li key={play.id} className="py-2">
              <p className="font-medium">{play.title}</p>
              <p className="text-muted-foreground">
                {play.creator ?? play.provider} ·{" "}
                {<DisplayDate value={play.timestamp} />}
              </p>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!file || busy}
          onClick={() => void prepare()}
          className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50"
        >
          Preparar importação
        </button>
        {busy && (
          <button
            type="button"
            onClick={() => abort.current?.abort()}
            className="rounded-md border px-3 py-2 text-sm"
          >
            Cancelar
          </button>
        )}
        {session && !busy && preview.length > 0 && (
          <button
            type="button"
            onClick={() => onReady(session)}
            className="rounded-md border px-3 py-2 text-sm"
          >
            Importar e sincronizar
          </button>
        )}
      </div>
    </section>
  );
}
