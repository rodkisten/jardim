import { Suspense, useEffect, useState, type ReactNode } from "react"

/** Keep browser-only imports and effects outside the initial server render. */
export function BrowserIsland({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? <Suspense fallback={fallback}>{children}</Suspense> : fallback
}
