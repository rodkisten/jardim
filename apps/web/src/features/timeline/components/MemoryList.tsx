import { TimelineDayHeader } from "./TimelineDayHeader";
import { TimelineDaySummary } from "./TimelineDaySummary";
import { TimelineEntries } from "./TimelineEntries";
import { useMemoryListLayout } from "../hooks/useMemoryListLayout";
import type { TimelineSearch } from "../../../utils/timeline-context";
import type { Memory } from "@rodkisten/jardim-contracts";
import { SurfaceLoading, SurfaceState } from "../../../components/SurfaceState";
export function MemoryList({
  memories,
  loading,
  error,
  context,
  activities,
  compact = false,
  mode,
}: {
  memories: Memory[];
  loading: boolean;
  error: string | null;
  context?: TimelineSearch;
  activities?: ReadonlyMap<
    string,
    import("../../activity/lib/types").ActivityRecord
  >;
  compact?: boolean;
  mode?: "editorial" | "compact" | "album";
}) {
  const { root, virtual, windowList, rendered, margin } = useMemoryListLayout(
    memories,
    mode,
    loading,
    error,
  );
  if (error)
    return (
      <SurfaceState
        error
        title="Não foi possível abrir as memórias"
        description={error}
      />
    );
  if (loading)
    return <SurfaceLoading label="Carregando memórias" compact={compact} />;
  if (!memories.length)
    return (
      <SurfaceState
        title="Nenhuma memória por aqui"
        description="Experimente outros filtros ou registre uma nova memória."
      />
    );
  return (
    <div
      ref={root}
      className={virtual ? "relative" : "space-y-5"}
      style={virtual ? { height: windowList.getTotalSize() } : undefined}
    >
      {rendered.map(({ group, item, full, first, key }) => (
        <section
          key={key}
          ref={item ? windowList.measureElement : undefined}
          data-index={item?.index}
          style={
            item
              ? {
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${item.start - margin}px)`,
                }
              : undefined
          }
          data-timeline-day={mode ? group.key : undefined}
          data-date-snap={first ? group.key : undefined}
          className={
            "space-y-3 scroll-mt-20 " +
            (virtual && first && item?.index !== 0 ? "pt-6" : "")
          }
        >
          <TimelineDayHeader
            group={group}
            full={full}
            first={first}
            mode={mode}
          />
          {first && mode === "editorial" && full.memories.length >= 3 && (
            <TimelineDaySummary memories={full.memories} />
          )}
          <TimelineEntries
            memories={group.memories}
            mode={mode}
            compact={compact}
            context={context}
            activities={activities}
          />
        </section>
      ))}
    </div>
  );
}
