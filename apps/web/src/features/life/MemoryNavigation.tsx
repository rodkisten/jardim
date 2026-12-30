import { BookOpen, CalendarDays, Image as ImageIcon, UsersRound } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

export type MemoryView = "timeline" | "inbox" | "context" | "album";
const tabs = [
  { id: "timeline", label: "Timeline", icon: CalendarDays },
  { id: "inbox", label: "Sementes", icon: BookOpen },
  { id: "context", label: "Contextos", icon: UsersRound },
  { id: "album", label: "Acervo", icon: ImageIcon },
] as const;

export function MemoryNavigation({ view, onChange }: {
  view: MemoryView;
  onChange: (view: MemoryView) => void;
}) {
  const reduced = useReducedMotion();
  return (
    <nav aria-label="Minha história" className="grid grid-cols-4 gap-1 rounded-2xl border border-border/70 bg-muted/40 p-1">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" aria-pressed={view === id}
          onClick={() => onChange(id)}
          className="relative isolate flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-medium text-muted-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring aria-pressed:text-foreground">
          {view === id && (
            <motion.span aria-hidden="true" layoutId="life-navigation-selection"
              transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 32 }}
              className="absolute inset-0 -z-10 rounded-xl border border-border/70 bg-card shadow-sm" />
          )}
          <Icon aria-hidden="true" className="size-[18px]" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
