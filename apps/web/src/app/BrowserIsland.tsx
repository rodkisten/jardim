/*import { Suspense, useEffect, useState, type ReactNode } from "react"

// Keep browser-only imports and effects outside the initial server render.
export function BrowserIsland({ children, fallback = null }: { children: ReactNode; fallback?: ReactNode }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? <Suspense fallback={fallback}>{children}</Suspense> : fallback
}
*/

import {
  Suspense,
  useEffect,
  useState,
  type ReactNode,
} from "react";

interface BrowserIslandProps {
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Defers rendering until client hydration completes.
 *
 * Pair with React.lazy for browser-only modules
 * that must not be evaluated during SSR.
 */
export function BrowserIsland({
  children,
  fallback = null,
}: BrowserIslandProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return fallback;
  }

  return (
    <Suspense fallback={fallback}>
      {children}
    </Suspense>
  );
}
