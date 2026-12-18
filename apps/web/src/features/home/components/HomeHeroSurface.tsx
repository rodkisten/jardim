import type { ReactNode } from "react"
import { Flower2 } from "lucide-react"
export function HomeHeroSurface({
  now,
  editorial,
  headingOnly = false,
  action,
  wrap,
}: {
  now: Date
  editorial?: ReactNode
  headingOnly?: boolean
  action?: ReactNode
  wrap?: (heading: ReactNode) => ReactNode
}) {
  const content = editorial ?? <>
      <p className="text-xs opacity-80">
        {now.toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          timeZone: "America/Sao_Paulo",
        })}
      </p>
      <h1 className="mt-1 font-serif text-[clamp(2.25rem,7vw,2.75rem)] font-semibold leading-[1.12] tracking-[-.045em]">
        O jardim do Rod
      </h1>
      <p className="mt-1 text-xs italic opacity-80">
        Todas as minhas eras florescem aqui.
      </p>
      </>
  if (headingOnly) return <>{content}</>
  const heading = (
    <div className="relative z-10">
      {content}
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
