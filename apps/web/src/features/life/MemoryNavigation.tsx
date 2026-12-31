import { useId } from "react";
import { BookOpen, CalendarDays, History, Image as ImageIcon, UsersRound } from "lucide-react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { liquidGlassSurface } from "../../app/liquid-glass";

export type MemoryView = "timeline" | "inbox" | "context" | "album" | "epochs";
const tabs = [
  { id: "timeline", label: "Timeline", icon: CalendarDays },
  { id: "inbox", label: "Sementes", icon: BookOpen },
  { id: "context", label: "Contextos", icon: UsersRound },
  { id: "album", label: "Acervo", icon: ImageIcon },
  { id: "epochs", label: "Épocas", icon: History },
] as const;

export function MemoryNavigation({ view, onChange, pending }: {
  view: MemoryView;
  onChange: (view: MemoryView) => void;
  pending?: number;
}) {
  const reduced = useReducedMotion();
  const groupId = useId();
  return (
    <LayoutGroup id={groupId}>
      <nav aria-label="Minha história" className={liquidGlassSurface + " grid grid-cols-5 gap-0.5 p-1 sm:gap-1 sm:p-1.5"}>
        {tabs.map(({ id, label, icon: Icon }) => (
          <motion.button key={id} type="button" aria-pressed={view === id}
            aria-label={id === "inbox" && pending ? label + ", " + pending + " lembranças por organizar" : label}
            onClick={() => onChange(id)}
            whileTap={reduced ? undefined : { scale: 0.96 }}
            className="relative isolate flex min-h-14 min-w-0 touch-manipulation flex-col items-center justify-center gap-1 rounded-full px-0.5 text-[10px] sm:text-xs font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:text-primary">
            {view === id && (
              <motion.span aria-hidden="true" layoutId="life-navigation-selection"
                initial={false}
                transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 -z-10 rounded-full border border-white/10 bg-white/10 shadow-[inset_0_1px_1px_#ffffff26]" />
            )}
            <span className="relative">
              <Icon aria-hidden="true" className="size-5" strokeWidth={view === id ? 2.4 : 1.7} />
              {id === "inbox" && Boolean(pending) && <span aria-hidden="true" className="absolute -right-2 -top-1 size-2 rounded-full bg-primary ring-2 ring-background" />}
            </span>
            <span>{label}</span>
          </motion.button>
        ))}
      </nav>
    </LayoutGroup>
  );
}
