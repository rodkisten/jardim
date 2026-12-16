import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Cross,
  Search,
  MoonStar,
} from "lucide-react"
import type { ReactNode } from "react"
export const dimensions = [
  {
    to: "/astro",
    title: "Astro",
    description: "Entre o céu e a terra",
    icon: MoonStar,
    tone: "astro",
  },
  {
    to: "/herbarium",
    title: "Herbário",
    description: "Palavras que criam raízes",
    icon: BookOpen,
    tone: "herbarium",
  },
  {
    to: "/faith",
    title: "Santuário",
    description: "Fé e contemplação",
    icon: Cross,
    tone: "faith",
  },
  {
    to: "/acervo",
    title: "Acervo",
    description: "Guarde suas descobertas",
    icon: Search,
    tone: "culture",
  },
  {
    to: "/timeline",
    title: "Memórias",
    description: "O que ficou de cada dia",
    icon: CalendarDays,
    tone: "memory",
  },
  {
    to: "/mood",
    title: "Clima Interior",
    description: "Escreva o que sente",
    icon: BookOpen,
    tone: "interior",
  },
] as const
export function HomeDimensions({
  enabled,
  link,
}: {
  enabled: (to: string) => boolean
  link: (
    to: (typeof dimensions)[number]["to"],
    children: ReactNode,
    tone: string,
  ) => ReactNode
}) {
  return (
    <section className="space-y-3">
      <h2 className="jardim-editorial font-serif text-xl">Cultive seu mundo</h2>
      <div className="grid grid-cols-2 gap-3">
        {dimensions
          .filter((item) => enabled(item.to))
          .map(({ to, title, description, icon: Icon, tone }) =>
            link(
              to,
              <>
                <div className="flex items-center justify-between">
                  <Icon
                    className="size-5 text-[var(--home-accent)]"
                    strokeWidth={1.5}
                  />
                  <ArrowUpRight className="size-4 opacity-60" />
                </div>
                <div>
                  <h3 className="text-sm font-medium">{title}</h3>
                  <p className="mt-1 text-xs opacity-80">{description}</p>
                </div>
              </>,
              tone,
            ),
          )}
      </div>
    </section>
  )
}
