import { useQuery } from "@tanstack/react-query";
import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { acousticBatchResponse } from "@rodkisten/jardim-contracts";
import { Link, useLoaderData } from "@tanstack/react-router";
import { ArrowUpRight, Headphones, Music2, Clock, CalendarDays } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { readTrackHistory, refreshTrackHistory } from "./track-history";
import { buildHarmoniaCatalog } from "../../utils/harmonia-catalog";
import type { loadTrack } from "./track-data";
import { spotifyPreviewAlbum } from "../../utils/spotify-preview-album";

const number = new Intl.NumberFormat("pt-BR");
const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" });

function duration(ms: number) {
  const minutes = Math.floor(ms / 60000);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}min`;
}

const acousticLabels: Record<string, string> = {
  bpm: "BPM", energy: "Energia", danceability: "Danceabilidade",
  valence: "Valência", acousticness: "Acusticidade",
  instrumentalness: "Instrumentalidade", liveness: "Presença ao vivo",
  speechiness: "Presença de fala", loudness: "Loudness",
};

function AcousticProfile({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["resonance", "acoustic", id],
    queryFn: async ({ signal }) => {
      const response = await fetchProtocol("/v2/music/acoustic-enrichment", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id] }), signal,
      });
      if (!response.ok) throw Error("Análise indisponível");
      return acousticBatchResponse.parse(await response.json());
    },
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const result = query.data;
  const measurements = result?.status === "ok"
    ? result.tracks.find((track) => track.spotifyId === id)?.measurements ?? []
    : [];
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight">Perfil acústico</h2>
      {query.isPending ? <p role="status" className="text-sm text-muted-foreground">Consultando ReccoBeats…</p> : measurements.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {measurements.map(({ dimension, value }) => {
            const ratio = ["energy", "danceability", "valence", "acousticness", "instrumentalness", "liveness", "speechiness"].includes(dimension);
            return <div key={dimension} className="space-y-2 rounded-2xl border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">{acousticLabels[dimension] ?? dimension}</p>
              <p className="text-xl font-semibold tabular-nums">{number.format(ratio ? Math.round(value * 100) : Math.round(value * 100) / 100)}{ratio ? "%" : dimension === "loudness" ? " dB" : ""}</p>
              {ratio && <progress className="h-2 w-full accent-primary" max={1} value={value} aria-label={acousticLabels[dimension] ?? dimension} />}
              <p className="text-xs text-muted-foreground">ReccoBeats</p>
            </div>;
          })}
        </div>
      ) : <div className="space-y-2 rounded-2xl border border-border p-4 text-sm text-muted-foreground">
        <p>{result?.status === "ok" ? "Nenhuma medição disponível para esta faixa." : "Provedor acústico indisponível no momento."}</p>
        <button type="button" className="underline" onClick={() => void query.refetch()} disabled={query.isFetching || (result?.status === "retry" && Date.now() < result.retryAt)}>Consultar novamente</button>
      </div>}
    </section>
  );
}

function LocalWaveform({ title }: { title: string }) {
  const [peaks, setPeaks] = useState<number[]>([]);
  const [status, setStatus] = useState("");
  const generation = useRef(0);
  useEffect(() => () => { generation.current += 1; }, []);
  async function analyze(file: File) {
    const current = ++generation.current;
    setPeaks([]);
    if (file.size > 30 * 1024 * 1024) {
      setStatus("Selecione um áudio de até 30 MB.");
      return;
    }
    setStatus("Analisando áudio local…");
    let context: AudioContext | undefined;
    try {
      context = new AudioContext();
      const audio = await context.decodeAudioData(await file.arrayBuffer());
      const values = Array.from({ length: 128 }, (_, index) => {
        const start = Math.floor(index * audio.length / 128);
        const end = Math.floor((index + 1) * audio.length / 128);
        let peak = 0;
        for (let channel = 0; channel < audio.numberOfChannels; channel++) {
          const samples = audio.getChannelData(channel);
          for (let i = start; i < end; i++) peak = Math.max(peak, Math.abs(samples[i] ?? 0));
        }
        return Math.min(1, peak);
      });
      if (generation.current === current) {
        setPeaks(values);
        setStatus(file.name + " · " + Math.round(audio.duration) + " s · arquivo local não verificado");
      }
    } catch {
      if (generation.current === current) setStatus("Não foi possível decodificar este áudio.");
    } finally {
      await context?.close().catch(() => {});
    }
  }
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight">Forma de onda</h2>
      <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
        {peaks.length > 0 ? (
          <svg viewBox="0 0 512 96" className="h-24 w-full text-primary" role="img" aria-label={"Forma de onda do arquivo local selecionado para " + title}>
            {peaks.map((peak, index) => <rect key={index} x={index * 4} y={48 - peak * 46} width={2.5} height={Math.max(1, peak * 92)} rx={1} fill="currentColor" />)}
          </svg>
        ) : <p className="text-sm text-muted-foreground">Nenhum áudio disponível para análise. Selecione um arquivo local para visualizar sua forma de onda real.</p>}
        <label className="block text-sm font-medium">Analisar arquivo de áudio
          <input type="file" accept="audio/*" className="mt-2 block w-full text-xs" onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) void analyze(file); }} />
        </label>
        <p role="status" className="text-xs text-muted-foreground">{status || "Processamento no dispositivo, sem upload."}</p>
      </div>
    </section>
  );
}

export function TrackDetail() {
  const { href, track: initialTrack, history: initialHistory, artwork, ambient, metadata, spotify } = useLoaderData({
    strict: false,
  }) as Awaited<ReturnType<typeof loadTrack>>;
  const id = href.split("/").pop()!;
  const liveHistory = useLiveQuery(() => readTrackHistory(id), [id]);
  const history = liveHistory ?? initialHistory;
  const track = buildHarmoniaCatalog(history, initialTrack?.features ?? [])[0];
  const [refreshStatus, setRefreshStatus] = useState("Atualizando histórico…");
  useEffect(() => {
    let active = true;
    setRefreshStatus("Atualizando histórico…");
    void refreshTrackHistory(id).then(results => {
      if (active) setRefreshStatus(results.every(result => result.status === "fulfilled") ? "Histórico consultado" : "Histórico parcial · sincronização indisponível");
    });
    return () => { active = false; };
  }, [id]);
  const [blobUrl, setBlobUrl] = useState<string>();
  useEffect(() => {
    if (!metadata?.image || artwork) return;
    const url = URL.createObjectURL(metadata.image);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [metadata?.image, artwork]);
  const title = spotify?.name ?? track?.title ?? metadata?.title ?? "Faixa do Spotify";
  const cover = artwork ?? (metadata?.image ? blobUrl : undefined);
  const preview = spotifyPreviewAlbum(metadata?.description);
  const [ambientFailed, setAmbientFailed] = useState(false);
  useEffect(() => setAmbientFailed(false), [ambient]);
  const stats = [
    { label: "Reproduções registradas", value: number.format(track?.plays ?? 0), Icon: Headphones },
    { label: "Tempo ouvido conhecido", value: track?.knownDuration ? duration(track.playedMs) : "—", Icon: Clock },
    { label: "Primeiro registro", value: track ? date.format(new Date(track.first)) : "—", Icon: CalendarDays },
    { label: "Último registro", value: track ? date.format(new Date(track.last)) : "—", Icon: CalendarDays },
  ];
  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 pb-24 pt-4 sm:px-8">
      <header className="relative isolate overflow-hidden rounded-3xl bg-neutral-900 p-6 text-white sm:p-10">
        {ambient && !ambientFailed ? <img src={ambient} onError={() => setAmbientFailed(true)} alt="" className="pointer-events-none absolute inset-0 -z-20 size-full object-cover opacity-80" /> : cover && <img src={cover} alt="" className="pointer-events-none absolute -left-16 -top-16 -z-20 size-80 scale-125 object-cover opacity-60 blur-3xl" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-transparent to-neutral-950/90" />
        <p className="mb-6 text-xs font-medium tracking-widest text-white/70">JARDIM · RESONANCE</p>
        <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-end">
          <div className="relative grid aspect-square w-48 max-w-full shrink-0 place-items-center self-center overflow-hidden rounded-full border-8 border-neutral-950 bg-neutral-950 shadow-2xl sm:self-auto">
            {cover ? <img src={cover} alt={title} className="size-[64%] rounded-full object-cover" /> : <Music2 className="size-12 text-white/50" />}
            <span aria-hidden="true" className="pointer-events-none absolute inset-1 rounded-full border border-white/15" />
            <span aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-full border border-white/10" />
            <span aria-hidden="true" className="pointer-events-none absolute size-3 rounded-full border border-white/20 bg-neutral-950" />
          </div>
          <div className="min-w-0 space-y-3">
            <p className="text-xs text-white/70">Spotify · Faixa</p>
            <h1 className="break-words text-3xl font-bold tracking-tight sm:text-5xl">{title}</h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-white/80">
              {spotify ? (
                <>
                  {spotify.artists.map((artist) => (
                    <Link key={artist.id} to="/media/$kind/$id" params={{ kind: "artist", id: artist.id }} className="rounded-full bg-white/10 px-3 py-1 hover:bg-white/20">{artist.name}</Link>
                  ))}
                  <Link to="/media/$kind/$id" params={{ kind: "album", id: spotify.album.id }} className="rounded-full bg-white/10 px-3 py-1 hover:bg-white/20">{spotify.album.name} <span aria-hidden="true">↗</span></Link>
                </>
              ) : [track?.artist || preview?.artist, track?.album || preview?.album].filter(Boolean).join(" · ")}
            </div>
            <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-neutral-900">Ouvir no Spotify <ArrowUpRight className="size-4" /></a>
          </div>
        </div>
      </header>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Sua história</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map(({ label, value, Icon }) => (
            <div key={label} className="space-y-2 rounded-2xl border border-border bg-card p-3 ">
              <Icon className="size-4 text-muted-foreground" />
              <p className="text-2xl font-semibold tabular-nums">{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{refreshStatus}. Histórico importado e reproduções recentes disponíveis. Registros sem duração não entram no tempo ouvido.</p>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Anatomia da faixa</h2>
        {track?.features.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {track.features.map((feature, index) => <div key={index} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{feature.dimension}</p>
            <p className="text-xl font-semibold tabular-nums">{number.format(feature.value)}</p>
            <p className="text-xs text-muted-foreground">{feature.provider}</p>
          </div>)}
        </div> : <p className="text-sm text-muted-foreground">Ainda não há dados acústicos registrados.</p>}
      </section>
      <AcousticProfile id={id} />
      <LocalWaveform key={id} title={title} />
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Últimas reproduções</h2>
        {history.length ? <div className="divide-y divide-border rounded-2xl border border-border bg-card px-4">
          {history.slice(0, 30).map((row) => <div key={row.id} className="flex items-center justify-between gap-3 py-3 text-sm">
            <time dateTime={row.occurredAt}>{date.format(new Date(row.occurredAt))}</time>
            <span className="text-muted-foreground">{row.playedMs === undefined ? "Duração desconhecida" : `${Math.floor(row.playedMs / 60000)}:${String(Math.floor(row.playedMs / 1000) % 60).padStart(2, "0")}`}</span>
          </div>)}
        </div> : <p className="text-sm text-muted-foreground">Nenhuma reprodução encontrada nas fontes consultadas.</p>}
      </section>
    </main>
  );
}
