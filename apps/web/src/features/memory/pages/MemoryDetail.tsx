import { useEffect, useRef } from "react";
import { reportDuration } from "../../../app/observability/performance";
import "../../../components/media-motion.css";
import { memoryTransitionEnabled } from "../../../utils/memory-transition";
import { SurfaceReveal } from "../../../components/SurfaceState";
import { ArrowLeft } from "lucide-react";
import { Link, useSearch } from "@tanstack/react-router";
import { useMemoryDetail } from "../hooks/useMemoryDetail";
import { MemoryDetailBody } from "../components/MemoryDetailBody";
import { AudioTargetContext } from "../../../components/audio-target-context";
import { MemoryNeighbors } from "../components/MemoryNeighbors";
export function MemoryDetail({ id }: { id: string }) {
  const { mode, audioId, audioStartMs } = useSearch({ from: "/memories/$id" });
  const editing = mode === "edit";
  const model = useMemoryDetail(id);
  const { loading, error, memory, hashtagIndex, context } = model;
  const measurement = useRef<{
    id: string;
    start: number;
    reported: boolean;
  } | null>(null);
  useEffect(() => {
    if (measurement.current?.id !== id) {
      measurement.current = { id, start: performance.now(), reported: false };
    }
    const current = measurement.current;
    if (current.reported || (loading && !error)) return;
    const frame = requestAnimationFrame(() => {
      if (current.reported) return;
      current.reported = true;
      reportDuration("memory.open", current.start, Boolean(error || !memory));
    });
    return () => cancelAnimationFrame(frame);
  }, [id, loading, error, memory]);
  return (
    <article className="jardim-memory-detail mx-auto min-w-0 max-w-2xl space-y-1.5 pb-4">
      {!editing && (
        <Link
          viewTransition={memoryTransitionEnabled()}
          to="/timeline"
          search={context ?? {}}
          className="inline-flex min-h-9 items-center gap-2 text-xs text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Voltar à timeline
        </Link>
      )}
      <SurfaceReveal loading={loading && !error} label="Carregando memória">
        {error ? (
          <p role="alert">{error}</p>
        ) : loading ? null : !memory ? (
          <p>Memória indisponível neste dispositivo.</p>
        ) : (
          <>
            <AudioTargetContext.Provider value={{ audioId, audioStartMs }}>
              <MemoryDetailBody memory={memory} hashtagIndex={hashtagIndex} />
            </AudioTargetContext.Provider>
            {!editing && <MemoryNeighbors model={model} />}
          </>
        )}
      </SurfaceReveal>
    </article>
  );
}
