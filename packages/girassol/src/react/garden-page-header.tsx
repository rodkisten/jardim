import type { CSSProperties, ReactNode } from "react"

export function GardenPageHeader({
  title,
  category,
  description,
  accent,
  actions,
}: {
  title: string
  category: string
  description?: string
  accent?: string
  actions?: ReactNode
}) {
  return (
    <header
      style={{ "--page-accent": accent ?? "var(--primary)" } as CSSProperties}
      className="min-w-0 space-y-3 pb-3 pt-4 motion-safe:animate-[garden-header-enter_480ms_cubic-bezier(.22,1,.36,1)_both]"
    >
      <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.18em] text-[color:var(--page-accent)]">
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-current"
        />
        {category}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-serif text-[clamp(2.25rem,7vw,2.75rem)] font-semibold leading-[1.12] tracking-[-.045em] text-foreground">
          {title}
        </h1>
        {actions}
      </div>
      {description && (
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      <div aria-hidden="true" className="flex items-center gap-2 pt-3">
        <span className="h-0.5 w-8 rounded-full bg-[var(--page-accent)]" />
        <span className="h-px flex-1 bg-border/60" />
      </div>
    </header>
  )
}
