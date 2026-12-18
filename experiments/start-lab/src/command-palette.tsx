"use client"
import { useEffect, useRef, useState } from "react"
import { Link } from "@tanstack/react-router"
import { sections } from "./navigation"
export function CommandPalette() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState("")
  const open = () => {
    setQuery("")
    dialog.current?.showModal()
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        if (!dialog.current?.open) open()
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [])
  const matches = sections.filter((s) =>
    (s.label + " " + s.description)
      .toLocaleLowerCase("pt-BR")
      .includes(query.toLocaleLowerCase("pt-BR")),
  )
  return (
    <>
      <button
        type="button"
        onClick={open}
        className="rounded-full border border-border px-3 py-2 text-xs text-muted-foreground"
      >
        Buscar <span className="hidden sm:inline">⌘K</span>
      </button>
      <dialog
        ref={dialog}
        aria-label="Buscar seções"
        className="fixed inset-x-0 top-[12vh] mx-auto w-[min(92vw,30rem)] rounded-2xl border border-border bg-card p-4 text-foreground shadow-2xl backdrop:bg-black/60"
      >
        <div className="flex gap-2">
          <input
            autoFocus
            aria-label="Buscar seções"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar no laboratório…"
            className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2"
          />
          <button
            onClick={() => dialog.current?.close()}
            className="px-2 text-sm"
          >
            Fechar
          </button>
        </div>
        <div className="mt-3 space-y-1">
          {matches.map((s) => (
            <Link
              key={s.to}
              to={s.to}
              onClick={() => dialog.current?.close()}
              className="block rounded-xl p-3 hover:bg-muted"
            >
              <span className="block text-sm font-medium">{s.label}</span>
              <span className="text-xs text-muted-foreground">
                {s.description}
              </span>
            </Link>
          ))}
          {matches.length === 0 && (
            <p className="p-3 text-sm text-muted-foreground">
              Nenhuma seção encontrada.
            </p>
          )}
        </div>
      </dialog>
    </>
  )
}
