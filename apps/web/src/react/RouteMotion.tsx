import { useLayoutEffect, useRef, type ReactNode } from "react"

export function RouteMotion({
  pathname,
  children,
}: {
  pathname: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const previous = useRef(pathname)
  useLayoutEffect(() => {
    if (previous.current === pathname) return
    previous.current = pathname
    const node = ref.current
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return
    const animation = node.animate?.([{ opacity: 0.92 }, { opacity: 1 }], {
      duration: 150,
      easing: "cubic-bezier(.2,0,0,1)",
    })
    return () => animation?.cancel()
  }, [pathname])
  return (
    <div ref={ref} className="jardim-route-motion">
      {children}
    </div>
  )
}
