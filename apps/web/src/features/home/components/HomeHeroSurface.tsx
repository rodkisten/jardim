import type { ReactNode } from "react"
import { Flower2 } from "lucide-react"
export function HomeHeroSurface({
  now,
  action,
  wrap,
}: {
  now: Date
  action?: ReactNode
  wrap?: (heading: ReactNode) => ReactNode
}) {
  const heading = (
    <div className="relative z-10">
      <p className="text-xs opacity-80">
        {now.toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          timeZone: "America/Sao_Paulo",
        })}
      </p>
      <h1 className="jardim-editorial mt-1 font-serif text-2xl sm:text-3xl">
        O jardim do Rod
      </h1>
      <p className="mt-1 text-xs italic opacity-80">
        Todas as minhas eras florescem aqui.
      </p>
      {action}
    </div>
  )
  if (wrap) return <>{wrap(heading)}</>
  return (
    <section className="relative overflow-hidden rounded-2xl border border-border bg-card px-4 py-4 sm:px-6">
      {heading}
      <Flower2
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-8 -right-5 size-36 text-primary opacity-10"
        strokeWidth={0.65}
      />
    </section>
  )
}
