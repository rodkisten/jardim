import { useRef, useEffect, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import {
  timelineWeek,
  movePeriod,
  validTimelineDay,
} from "../../../utils/timeline";
export function TimelineCalendar({
  anchor,
  today,
  counts,
  onSelect,
  onMove,
  onToday,
}: {
  anchor: string;
  today: string;
  counts: ReadonlyMap<string, number>;
  onSelect: (day: string) => void;
  onMove: (day: string) => void;
  onToday: () => void;
}) {
  const days = timelineWeek(anchor);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const previous = useRef(days[0]);
  const direction =
    days[0] === previous.current ? 0 : days[0] > previous.current ? 1 : -1;
  // Record the committed week after rendering, not during navigation callbacks.
  useEffect(() => {
    previous.current = days[0];
  }, [days[0]]);
  const month = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(anchor + "T12:00:00Z"));
  return (
    <section
      aria-label="Calendário da linha do tempo"
      className="space-y-1 rounded-xl border border-border bg-card px-2 py-1.5"
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Semana anterior"
          className="rounded-md p-1.5 hover:bg-muted"
          onClick={() => onMove(movePeriod(anchor, "week", -1))}
        >
          <ChevronLeft className="size-4" />
        </button>
        <label className="relative flex min-w-0 flex-1 items-center justify-center gap-2 text-xs font-medium">
          <CalendarDays className="size-4 text-primary" />
          {month}
          <input
            aria-label="Ir para data"
            type="date"
            value={anchor}
            className="absolute inset-0 w-full opacity-0"
            onChange={(e) => {
              const day = validTimelineDay(e.target.value);
              if (day) onSelect(day);
            }}
          />
        </label>
        <button
          type="button"
          aria-label="Próxima semana"
          className="rounded-md p-2 hover:bg-muted"
          onClick={() => onMove(movePeriod(anchor, "week", 1))}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div
        key={days[0]}
        style={{ "--week-direction": direction } as CSSProperties}
        className="timeline-week grid touch-pan-y grid-cols-7 gap-1"
        onPointerDown={(event) => {
          suppressClick.current = false;
          gesture.current =
            event.pointerType === "touch"
              ? { x: event.clientX, y: event.clientY }
              : null;
        }}
        onPointerCancel={() => {
          gesture.current = null;
        }}
        onPointerUp={(event) => {
          const start = gesture.current;
          gesture.current = null;
          if (!start) return;
          const dx = event.clientX - start.x,
            dy = event.clientY - start.y;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            suppressClick.current = true;
            onMove(movePeriod(anchor, "week", dx < 0 ? 1 : -1));
          }
        }}
        onClickCapture={(event) => {
          if (suppressClick.current) {
            event.preventDefault();
            event.stopPropagation();
            suppressClick.current = false;
          }
        }}
      >
        {days.map((day) => {
          const count = counts.get(day) ?? 0;
          const selected = day === anchor;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={selected}
              aria-current={day === today ? "date" : undefined}
              aria-label={day + ", " + count + " memórias"}
              onClick={() => onSelect(day)}
              className={
                "timeline-day flex min-w-0 flex-col items-center gap-0.5 rounded-lg py-1.5 " +
                (selected
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-muted")
              }
            >
              <span className="text-[10px] capitalize">
                {new Intl.DateTimeFormat("pt-BR", {
                  weekday: "short",
                  timeZone: "UTC",
                })
                  .format(new Date(day + "T12:00:00Z"))
                  .replace(".", "")}
              </span>
              <span className="text-sm font-medium tabular-nums">
                {day.slice(-2)}
              </span>
              <span className="flex h-1 gap-0.5" aria-hidden="true">
                {Array.from({ length: Math.min(3, count) }, (_, i) => (
                  <span
                    key={i}
                    className={
                      "size-1 rounded-full " +
                      (selected ? "bg-primary-foreground" : "bg-primary")
                    }
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{counts.get(anchor) ?? 0} memórias nesta data</span>
        {anchor !== today && (
          <button
            type="button"
            className="font-medium text-primary"
            onClick={onToday}
          >
            Hoje
          </button>
        )}
      </div>
    </section>
  );
}
