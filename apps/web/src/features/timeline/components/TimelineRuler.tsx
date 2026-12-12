import { useEffect, useState, type RefObject } from "react";
import { CalendarDays, ChevronUp } from "lucide-react";
export function TimelineRuler({
  root,
  months,
  onJump,
}: {
  root: RefObject<HTMLDivElement | null>;
  months: string[];
  onJump: (month: string) => void;
}) {
  const [active, setActive] = useState("");
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let frame = 0;
    let timer: ReturnType<typeof setTimeout>;
    const measure = () => {
      frame = 0;
      const sections = Array.from(
        root.current?.querySelectorAll<HTMLElement>("[data-timeline-day]") ??
          [],
      );
      const current = sections.find(
        (section) => section.getBoundingClientRect().bottom > 96,
      );
      const day = current?.dataset.timelineDay ?? "";
      setActive(day.slice(0, 7));
      setVisible(Boolean(day && sections[0]?.getBoundingClientRect().top < 96));
      clearTimeout(timer);
      timer = setTimeout(() => setVisible(false), 1800);
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", scroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener("scroll", scroll, true);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [root]);
  if (!months.length) return null;
  return (
    <aside
      className={
        "timeline-ruler fixed right-3 top-3 z-30 hidden md:flex items-center gap-1 rounded-full border border-border bg-card/95 p-1 shadow-sm backdrop-blur " +
        (visible ? "timeline-ruler-visible" : "")
      }
      aria-label="Navegação temporal"
    >
      <CalendarDays className="ml-1 size-3 text-primary" aria-hidden="true" />
      <select
        aria-label="Ir para mês"
        value={months.includes(active) ? active : months[0]}
        onChange={(event) => onJump(event.target.value)}
        className="max-w-28 bg-transparent text-xs text-foreground"
      >
        {months.map((month) => (
          <option key={month} value={month}>
            {new Intl.DateTimeFormat("pt-BR", {
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            }).format(new Date(month + "-01T12:00:00Z"))}
          </option>
        ))}
      </select>
      <button
        type="button"
        aria-label="Voltar ao início da timeline"
        className="rounded-full p-1"
        onClick={() =>
          root.current?.scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
            block: "start",
          })
        }
      >
        <ChevronUp className="size-4" />
      </button>
    </aside>
  );
}
