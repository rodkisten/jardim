"use client"
import { useEffect, useRef, useState } from "react"
import { Link, useRouterState } from "@tanstack/react-router"
import * as Dropdown from "@radix-ui/react-dropdown-menu"
import { House, LibraryBig, AudioLines, Ellipsis } from "lucide-react"
import { sections } from "./navigation"
import { navigationCapacity } from "./navigation-capacity"
const icons = { "/": House, "/alexandria": LibraryBig, "/studio": AudioLines }


const glass =
  "border-width[0.5px] border-white/05 bg-card/75 shadow-[inset_0_1px_1px_rgba(255,255,255,.12),0_12px_36px_rgba(0,0,0,.28)] backdrop-blur-2xl backdrop-saturate-150"

const item =
  "relative flex min-h-12 min-w-0 flex-1 items-center justify-center rounded-full text-muted-foreground transition-[background,color,transform] duration-200 active:scale-90 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring"
export function LiquidNavigation() {
  const ref = useRef<HTMLElement>(null)
  const [capacity, setCapacity] = useState<number>(sections.length)
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  useEffect(() => {
    const node = ref.current
    if (!node) return
    const measure = () =>
      setCapacity(navigationCapacity(node.clientWidth - 12, sections.length))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const visible = sections.slice(0, capacity),
    hidden = sections.slice(capacity)
  const hiddenActive = hidden.some((s) => s.to === pathname)
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-4 lg:hidden">
      <nav
        ref={ref}
        aria-label="Navegação móvel"
        data-liquid-navigation
        className={
          glass +
          " pointer-events-auto flex w-full max-w-sm items-center gap-1 rounded-full p-1.5"
        }
      >
        {visible.map((s) => {
          const Icon = icons[s.to]
          return (
            <Link
              key={s.to}
              to={s.to}
              aria-label={s.label}
              activeOptions={{ exact: true }}
              activeProps={{
                className:
                  "bg-white/10 text-foreground shadow-[inset_0_1px_1px_rgba(255,255,255,.12)]",
              }}
              className={item}
            >
              <Icon
                size={23}
                strokeWidth={pathname === s.to ? 2.5 : 1.7}
                aria-hidden="true"
              />
            </Link>
          )
        })}
        {hidden.length > 0 && (
          <Dropdown.Root>
            <Dropdown.Trigger
              aria-label="Mais seções"
              className={
                item + (hiddenActive ? " bg-white/10 text-foreground" : "")
              }
            >
              <Ellipsis size={24} />
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content
                side="top"
                align="end"
                sideOffset={12}
                collisionPadding={16}
                className={
                  glass +
                  " z-40 min-w-48 max-w-[calc(100vw-2rem)] rounded-3xl p-2 text-foreground outline-none"
                }
              >
                {hidden.map((s) => {
                  const Icon = icons[s.to]
                  return (
                    <Dropdown.Item key={s.to} asChild>
                      <Link
                        to={s.to}
                        className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm outline-none data-[highlighted]:bg-white/10"
                      >
                        <Icon size={20} />
                        <span>{s.label}</span>
                        {pathname === s.to && (
                          <span className="ml-auto size-1.5 rounded-full bg-primary" />
                        )}
                      </Link>
                    </Dropdown.Item>
                  )
                })}
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
        )}
      </nav>
    </div>
  )
}
