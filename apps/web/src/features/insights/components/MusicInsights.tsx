import { LayoutSortable, LayoutItem } from "../../../components/LayoutSortable";
import { LayoutEditToggle } from "../../../components/LayoutEditToggle";
import { useLayoutEditing } from "../../../hooks/useLayoutEditing";
import {
  useInsightSettings,
  updateInsights,
} from "../../../hooks/useInsightSettings";
import { MusicSophia } from "../../music/components/MusicSophia";
import { MusicHelios } from "../../music/components/MusicHelios";
import { MusicAtlas } from "../../music/components/MusicAtlas";
import { applyAtlas, atlasDB } from "../../../utils/music-atlas";
import { MusicAtmosphere } from "../../music/components/MusicAtmosphere";
import {
  applyAtmosphere,
  type AtmosphereSnapshot,
} from "../../../utils/music-atmosphere";
import { MusicChronos } from "../../music/components/MusicChronos";
import { MusicConstellations } from "../../music/components/MusicConstellations";
import { MusicDiscoveries } from "../../music/components/MusicDiscoveries";
import { HarmoniaPanel } from "../../music/components/HarmoniaPanel";
import { MusicExplorer } from "../../music/components/MusicExplorer";
import { deriveContext } from "../../../utils/music-context";
import { useMoodEntries } from "../../../utils/mood-db";
import { MusicMetadata } from "../../music/components/MusicMetadata";
import { importSpotifyArchive } from "../../../utils/spotify-archive";
import { importSpotify } from "../../../utils/spotify-history";
import { syncMusicHistory } from "../../../utils/music-sync";
import { MusicProviderCenter } from "../../music/components/MusicProviderCenter";
import { reconcileSpotifyPlayback } from "../../../utils/music-reconciliation";
import { useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button, Input } from "@rodkisten/girassol/react";
import {
  musicDB,
  manualListening,
  saveListening,
  importListening,
} from "../../../utils/music-insights-local";
export function MusicInsights() {
  const settings = useInsightSettings();
  const [section, setSection] = useState<
    "overview" | "library" | "discoveries" | "harmonia" | "settings"
  >("overview");
  const groups = {
    overview: ["helios", "chronos", "constellations"],
    library: ["explorer"],
    discoveries: ["discoveries", "sophia"],
    harmonia: ["harmonia"],
    settings: ["metadata", "atlas", "atmosphere"],
  };
  const editing = useLayoutEditing();
  const rawRows = useLiveQuery(
    () => musicDB.listening.orderBy("occurredAt").reverse().toArray(),
    [],
  );
  const rows = useMemo(
    () => rawRows && reconcileSpotifyPlayback(rawRows),
    [rawRows],
  );
  const [title, setTitle] = useState(""),
    [artist, setArtist] = useState(""),
    [bpm, setBpm] = useState(""),
    [mood, setMood] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const archiveAbort = useRef<AbortController | null>(null);
  const { entries } = useMoodEntries();
  const [enrich, setEnrich] = useState(false);
  const hemisphere = settings.hemisphere;
  const [atmosphere, setAtmosphere] = useState<AtmosphereSnapshot | null>(null);
  const periods = useLiveQuery(
    () => atlasDB.periods.orderBy("from").toArray(),
    [],
  );
  const [atlasEnabled, setAtlasEnabled] = useState(false);
  const locatedRows = useMemo(
    () =>
      atlasEnabled && settings.sections.atlas
        ? applyAtlas(rows ?? [], periods ?? [])
        : (rows ?? []),
    [rows, periods, atlasEnabled, settings.sections.atlas],
  );
  const baseRows = useMemo(
    () =>
      enrich
        ? locatedRows.map((row) => ({
            ...row,
            context: deriveContext(
              row,
              entries,
              hemisphere || undefined,
              settings.moodHours,
            ),
          }))
        : locatedRows,
    [locatedRows, entries, enrich, hemisphere, settings.moodHours],
  );
  const contextualRows = useMemo(
    () =>
      applyAtmosphere(
        baseRows,
        settings.sections.atmosphere ? atmosphere : null,
      ),
    [baseRows, atmosphere, settings.sections.atmosphere],
  );
  async function syncRecent(
    provider: "spotify" | "lastfm" = "spotify",
    mode: "recent" | "backfill" = "recent",
  ) {
    setBusy(true);
    setStatus("");
    try {
      const result = await syncMusicHistory(provider, mode);
      setStatus(
        result.added +
          " novas escutas · " +
          result.duplicates +
          " já registradas",
      );
    } catch {
      setStatus(
        "Não foi possível sincronizar. Confira a configuração do provider nas integrações.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function capture() {
    setBusy(true);
    setStatus("");
    try {
      const event = manualListening(
        title,
        artist,
        bpm ? Number(bpm) : undefined,
      );
      await saveListening({
        ...event,
        context: { ...event.context, mood: mood.trim() || undefined },
      });
      setTitle("");
      setArtist("");
      setBpm("");
      setMood("");
      setStatus("Escuta registrada.");
    } catch {
      setStatus("Não foi possível registrar. Verifique os campos.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className={
        settings.density === "compact"
          ? "space-y-2 rounded-2xl border border-border bg-card p-2"
          : "space-y-4 rounded-2xl border border-border bg-card p-4"
      }
    >
      <div>
        <h2 className="jardim-editorial text-xl">DNA musical</h2>
        <p className="text-xs text-muted-foreground">
          Escutas registradas neste dispositivo. Sem envio ao servidor.
        </p>
      </div>
      <nav
        aria-label="Seções musicais"
        className="flex gap-1 overflow-x-auto rounded-xl bg-muted/40 p-1"
      >
        {(
          [
            { id: "overview", label: "Visão geral" },
            { id: "library", label: "Biblioteca" },
            { id: "discoveries", label: "Descobertas" },
            { id: "harmonia", label: "Harmonia" },
            { id: "settings", label: "Ajustes" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={section === item.id}
            onClick={() => setSection(item.id)}
            className="shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
          >
            {item.label}
          </button>
        ))}
      </nav>
      <div hidden={section !== "settings"} className="space-y-3">
        <MusicProviderCenter busy={busy} sync={syncRecent} />
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void capture();
          }}
        >
          <Input
            aria-label="Música"
            placeholder="Música"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={300}
          />
          <Input
            aria-label="Artista"
            placeholder="Artista"
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            required
            maxLength={300}
          />
          <Input
            aria-label="BPM opcional"
            placeholder="BPM (opcional)"
            type="number"
            min={1}
            max={500}
            value={bpm}
            onChange={(e) => setBpm(e.target.value)}
          />
          <Input
            aria-label="Humor opcional"
            placeholder="Como estou me sentindo? (opcional)"
            value={mood}
            onChange={(e) => setMood(e.target.value)}
            maxLength={100}
          />
          <Button
            type="submit"
            disabled={busy || !title.trim() || !artist.trim()}
          >
            Registrar escuta
          </Button>
        </form>
        <label className="block text-sm">
          Importar histórico ZIP ou JSON (Jardim ou Spotify)
          <input
            type="file"
            accept=".zip,application/zip,.json,application/json"
            disabled={busy}
            className="block w-full text-xs"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setBusy(true);
              try {
                if (file.name.toLowerCase().endsWith(".zip")) {
                  const controller = new AbortController();
                  archiveAbort.current = controller;
                  const result = await importSpotifyArchive(
                    file,
                    setStatus,
                    controller.signal,
                  );
                  setStatus(
                    `${result.added} novas escutas · ${result.duplicates} duplicadas · ${result.skipped} ignoradas.`,
                  );
                  return;
                }
                if (file.size > 10_000_000) throw Error();
                const raw: unknown = JSON.parse(await file.text());
                if (
                  Array.isArray(raw) &&
                  raw.some(
                    (r) =>
                      r &&
                      typeof r === "object" &&
                      ("ts" in r || "endTime" in r),
                  )
                ) {
                  const result = await importSpotify(raw);
                  setStatus(
                    result.added +
                      " novas escutas · " +
                      result.duplicates +
                      " duplicadas · " +
                      result.skipped +
                      " ignoradas.",
                  );
                } else {
                  const count = await importListening(raw);
                  setStatus(count + " registros processados.");
                }
              } catch (error) {
                setStatus(
                  archiveAbort.current?.signal.aborted
                    ? "Importação interrompida. Os lotes concluídos foram preservados."
                    : error instanceof Error
                      ? error.message
                      : "Arquivo inválido.",
                );
              } finally {
                archiveAbort.current = null;
                setBusy(false);
              }
            }}
          />
        </label>
        {busy && archiveAbort.current && (
          <Button
            type="button"
            variant="outline"
            onClick={() => archiveAbort.current?.abort()}
          >
            Cancelar importação
          </Button>
        )}
        {status && (
          <p role="status" className="text-sm">
            {status}
          </p>
        )}
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enrich}
              onChange={(e) => setEnrich(e.target.checked)}
            />{" "}
            Cruzar contexto local (humor e Lua)
          </label>
          {enrich && (
            <>
              <p className="text-xs text-muted-foreground">
                Humor: último check-in até {settings.moodHours} horas antes da
                escuta. Lua: posição tropical calculada no instante. Nenhum dado
                é enviado ou gravado pelo cruzamento.
              </p>
              <label className="block text-sm">
                Hemisfério para estação meteorológica
                <select
                  className="block w-full rounded-lg border border-border bg-background p-2 text-base"
                  value={hemisphere}
                  onChange={(e) =>
                    updateInsights({
                      ...settings,
                      hemisphere: e.target.value as typeof hemisphere,
                    })
                  }
                >
                  <option value="">Desconhecido</option>
                  <option value="south">Sul</option>
                  <option value="north">Norte</option>
                </select>
              </label>
            </>
          )}
        </div>
      </div>
      <div className="space-y-2">
        <div hidden={section !== "settings"}>
          <LayoutEditToggle />
        </div>
        <LayoutSortable
          order={settings.order.filter((id) => settings.sections[id])}
          onChange={(next) => {
            try {
              const visible = new Set(next);
              let i = 0;
              updateInsights({
                ...settings,
                order: settings.order.map((id) =>
                  visible.has(id) ? next[i++] : id,
                ),
              });
            } catch {
              setStatus("Não foi possível salvar o layout.");
            }
          }}
        >
          {settings.order
            .filter((id) => settings.sections[id])
            .map((id) => (
              <div key={id} hidden={!groups[section].includes(id)}>
                <LayoutItem
                  id={id}
                  label={id}
                  enabled={editing && section === "settings"}
                >
                  {
                    {
                      metadata: (
                        <MusicMetadata
                          title={title}
                          artist={artist}
                          onSelect={(t, a) => {
                            setTitle(t);
                            setArtist(a);
                          }}
                        />
                      ),
                      atlas: (
                        <MusicAtlas
                          enabled={atlasEnabled}
                          onEnabled={setAtlasEnabled}
                        />
                      ),
                      atmosphere: <MusicAtmosphere onApply={setAtmosphere} />,
                      helios: (
                        <MusicHelios
                          rows={contextualRows}
                          periods={
                            atlasEnabled && settings.sections.atlas
                              ? (periods ?? [])
                              : []
                          }
                        />
                      ),
                      sophia: <MusicSophia rows={contextualRows} />,
                      discoveries: <MusicDiscoveries rows={contextualRows} />,
                      constellations: (
                        <MusicConstellations rows={contextualRows} />
                      ),
                      chronos: <MusicChronos rows={contextualRows} />,
                      harmonia: <HarmoniaPanel rows={rows ?? []} />,
                      explorer: <MusicExplorer rows={contextualRows} />,
                    }[id]
                  }
                </LayoutItem>
              </div>
            ))}
        </LayoutSortable>
      </div>
      <div hidden={section !== "settings"} className="space-y-3">
        <details>
          <summary className="text-sm">Histórico local</summary>
          {(rows ?? []).slice(0, settings.historyLimit).map((row) => (
            <div
              key={row.id}
              className="flex items-center justify-between gap-2 border-b border-border py-2 text-sm"
            >
              <span>
                {row.title} · {row.artist}
              </span>
              <Button
                variant="ghost"
                type="button"
                onClick={() => {
                  void musicDB.listening
                    .delete(row.id)
                    .catch(() => setStatus("Falha ao excluir."));
                }}
              >
                Excluir
              </Button>
            </div>
          ))}
        </details>
        <Button
          variant="outline"
          type="button"
          disabled={!rows?.length}
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(rows, null, 2)], {
                type: "application/json",
              }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = "jardim-listening.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          Exportar histórico
        </Button>
      </div>
    </section>
  );
}
