import { useEffect, useState } from "react";
import { ChevronDown, FileText } from "lucide-react";
import { Button } from "@rodkisten/girassol/react";
import { mediaTime } from "../utils/waveform";

type Segment = {
  ordinal: number;
  startMs: number;
  endMs: number;
  body: string;
};

type Transcript = {
  state: "not_indexed" | "pending" | "running" | "failed" | "complete";
  enabled: boolean;
  segments?: Segment[];
};

const labels = {
  not_indexed: "Ainda não transcrito",
  pending: "Na fila de transcrição",
  running: "Transcrevendo áudio…",
  failed: "Não foi possível transcrever",
  complete: "Transcrição concluída",
};

function responseError(status: number) {
  if (status === 404) return "Áudio ainda não sincronizado.";
  if (status === 409) return "Identidade do áudio indisponível.";
  if (status === 415) return "Formato ou tamanho de áudio não suportado.";
  if (status === 503) return "Transcrição temporariamente indisponível.";
  return "Não foi possível acessar a transcrição.";
}

function useTranscript(id: string, expanded: boolean) {
  const [data, setData] = useState<Transcript>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [requesting, setRequesting] = useState(false);
  const url = "/v2/transcripts/" + encodeURIComponent(id);

  useEffect(() => {
    if (!expanded) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const response = await fetch(url, {
          credentials: "same-origin",
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(10000),
          ]),
        });
        if (!response.ok) throw new Error(responseError(response.status));
        const next: Transcript = await response.json();
        if (controller.signal.aborted) return;
        setData(next);
        setError("");
        if (next.enabled && ["pending", "running"].includes(next.state))
          timer = setTimeout(() => void refresh(), 5000);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : responseError(0));
      }
    }
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [url, expanded, revision]);

  function refresh() {
    setRevision((value) => value + 1);
  }

  async function request(retry: boolean) {
    setRequesting(true);
    setError("");
    try {
      const response = await fetch(url + (retry ? "/retry" : ""), {
        method: "POST",
        credentials: "same-origin",
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error(responseError(response.status));
      await response.body?.cancel();
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : responseError(0));
    } finally {
      setRequesting(false);
    }
  }

  return { data, error, requesting, refresh, request };
}

function TranscriptSegments({
  segments,
  time,
  canSeek,
  onSeek,
}: {
  segments: Segment[];
  time: number;
  canSeek: boolean;
  onSeek: (seconds: number) => void;
}) {
  if (!segments.length)
    return <p className="text-muted-foreground">Nenhuma fala reconhecida.</p>;
  return (
    <ol className="max-h-64 space-y-1 overflow-y-auto">
      {segments.map((segment) => {
        const active = time * 1000 >= segment.startMs &&
          time * 1000 < segment.endMs;
        return (
          <li
            key={segment.ordinal}
            aria-current={active ? "true" : undefined}
            className={"flex items-start gap-2 rounded-md p-2 " +
              (active ? "bg-primary/10 text-foreground" : "text-muted-foreground")}
          >
            <button
              type="button"
              disabled={!canSeek}
              className="shrink-0 rounded px-1 py-0.5 font-mono text-primary disabled:opacity-50"
              aria-label={"Ir para " + mediaTime(segment.startMs / 1000)}
              onClick={() => onSeek(segment.startMs / 1000)}
            >
              {mediaTime(segment.startMs / 1000)}
            </button>
            <span className="min-w-0 select-text whitespace-pre-wrap break-words">
              {segment.body}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function VoiceTranscript({
  id,
  time,
  canSeek,
  onSeek,
  initiallyExpanded = false,
}: {
  id: string;
  time: number;
  canSeek: boolean;
  onSeek: (seconds: number) => void;
  initiallyExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const { data, error, requesting, refresh, request } = useTranscript(id, expanded);
  const actionable = data?.enabled &&
    (data.state === "not_indexed" || data.state === "failed");
  return (
    <section className="mt-2 border-t border-border/50 pt-1 text-xs">
      <button
        type="button"
        className="flex w-full items-center gap-2 rounded-md px-1 py-2 text-muted-foreground hover:text-foreground"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        <FileText className="size-4 shrink-0" />
        <span className="flex-1 text-left">Transcrição</span>
        <ChevronDown className={"size-4 transition-transform " + (expanded ? "rotate-180" : "")} />
      </button>
      {expanded && (
        <div className="space-y-2 pb-2">
          {error ? (
            <div className="flex items-center justify-between gap-2">
              <p role="alert" className="text-muted-foreground">{error}</p>
              <Button type="button" variant="ghost" size="sm" onClick={refresh}>
                Atualizar
              </Button>
            </div>
          ) : (
            <p role="status" className="text-muted-foreground">
              {!data ? "Carregando…" : !data.enabled && data.state !== "complete"
                ? "Transcrição indisponível no servidor."
                : labels[data.state]}
            </p>
          )}
          {actionable && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={requesting}
              onClick={() => void request(data.state === "failed")}
            >
              {requesting ? "Solicitando…" : data.state === "failed" ? "Tentar novamente" : "Transcrever áudio"}
            </Button>
          )}
          {data?.state === "complete" && (
            <TranscriptSegments
              segments={data.segments ?? []}
              time={time}
              canSeek={canSeek}
              onSeek={onSeek}
            />
          )}
        </div>
      )}
    </section>
  );
}
