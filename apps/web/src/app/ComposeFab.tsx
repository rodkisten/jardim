import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { AudioLines, BookOpen, FilePenLine, Plus } from "lucide-react"
import { DropdownMenu as Dropdown } from "radix-ui"
import "./glass-motion.css"
import { liquidGlassSurface } from "./liquid-glass"

export function ComposeFab({
  visible,
  collapsed,
}: {
  visible: boolean
  collapsed: boolean
}) {
  const [open, setOpen] = useState(false)
  if (!visible) return null
  const hidden = collapsed && !open
  const glass = liquidGlassSurface
  return (
    <Dropdown.Root open={open} onOpenChange={setOpen}>
      <Dropdown.Trigger
        aria-label="Criar"
        aria-hidden={hidden}
        tabIndex={hidden ? -1 : undefined}
        className={
          "fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-[max(0.75rem,calc((100%_-_48rem)/2_+_0.75rem))] z-50 grid size-[60px] place-items-center rounded-full text-foreground transition-[opacity,translate,scale] duration-[560ms] ease-[cubic-bezier(.22,1.12,.36,1)] active:scale-[.82] active:duration-100 motion-reduce:transition-none " +
          glass +
          (hidden
            ? " pointer-events-none translate-y-3 scale-75 opacity-0"
            : " translate-y-0 scale-100 opacity-100")
        }
      >
        <Plus
          className={
            "size-7 transition-transform duration-[420ms] ease-[cubic-bezier(.2,1.6,.4,1)] motion-reduce:transition-none " +
            (open ? "rotate-45" : "rotate-0")
          }
        />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          side="top"
          align="end"
          sideOffset={12}
          collisionPadding={12}
          className={
            glass +
            " z-[100] grid min-w-52 gap-1 rounded-3xl p-2 outline-none origin-bottom-right data-[state=open]:animate-[jardim-glass-open_380ms_cubic-bezier(.2,1.35,.4,1)_both] data-[state=closed]:animate-[jardim-glass-close_180ms_cubic-bezier(.4,0,1,1)_both] motion-reduce:animate-none"
          }
        >
          <Dropdown.Item asChild>
            <Link
              to="/studio"
              className="flex items-center gap-3 rounded-2xl p-3 text-sm outline-none data-[highlighted]:bg-white/15"
            >
              <AudioLines className="size-5" />
              Nota de voz
            </Link>
          </Dropdown.Item>
          <Dropdown.Item asChild>
            <Link
              to="/diary"
              className="flex items-center gap-3 rounded-2xl p-3 text-sm outline-none data-[highlighted]:bg-white/15"
            >
              <FilePenLine className="size-5" />
              Nota normal
            </Link>
          </Dropdown.Item>
          <Dropdown.Item asChild>
            <Link
              to="/diary"
              className="flex items-center gap-3 rounded-2xl p-3 text-sm outline-none data-[highlighted]:bg-white/15"
            >
              <BookOpen className="size-5" />
              Item do diário
            </Link>
          </Dropdown.Item>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  )
}
