"use client"
import { useState, type ReactNode } from "react"
import { Minus, Plus, Type } from "lucide-react"
import * as Dropdown from "@radix-ui/react-dropdown-menu"
export function ReaderControls({ children }: { children: ReactNode }) {
  const [size, setSize] = useState(18)
  const [wide, setWide] = useState(false)
  return (
    <section className="space-y-4">
      <div className="sticky top-16 z-10 flex justify-end">
        <div className="flex items-center gap-1 rounded-full border border-white/15 bg-card/75 p-1 shadow-lg backdrop-blur-2xl">
          <button
            aria-label="Diminuir texto"
            disabled={size <= 14}
            onClick={() => setSize((n) => Math.max(14, n - 2))}
            className="grid size-10 place-items-center rounded-full hover:bg-muted disabled:opacity-40"
          >
            <Minus size={18} />
          </button>
          <output className="px-1 text-xs tabular-nums">{size}</output>
          <button
            aria-label="Aumentar texto"
            disabled={size >= 28}
            onClick={() => setSize((n) => Math.min(28, n + 2))}
            className="grid size-10 place-items-center rounded-full hover:bg-muted disabled:opacity-40"
          >
            <Plus size={18} />
          </button>
          <Dropdown.Root>
            <Dropdown.Trigger
              aria-label="Preferências de leitura"
              className="grid size-10 place-items-center rounded-full hover:bg-muted"
            >
              <Type size={20} />
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content
                sideOffset={8}
                className="z-40 rounded-2xl border border-white/15 bg-card/90 p-2 shadow-xl backdrop-blur-2xl"
              >
                <Dropdown.CheckboxItem
                  checked={wide}
                  onCheckedChange={setWide}
                  className="rounded-xl px-4 py-3 text-sm outline-none data-[highlighted]:bg-muted"
                >
                  Largura expandida {wide ? "✓" : ""}
                </Dropdown.CheckboxItem>
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
        </div>
      </div>
      <div
        style={{ fontSize: size }}
        className={
          "mx-auto font-serif leading-[1.85] " +
          (wide ? "max-w-none" : "max-w-prose")
        }
      >
        {children}
      </div>
    </section>
  )
}
