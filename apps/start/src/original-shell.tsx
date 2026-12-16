import { useBackendCapability } from "./backend-capability"
import { ActivitySourceProvider } from "./activity-source-provider"
import { useRouterState } from "@tanstack/react-router"
import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useState,
  type ReactNode,
} from "react"
const Shell = lazy(() =>
  import("../../web/src/app/Shell").then((m) => ({ default: m.Shell })),
)
class ShellBoundary extends Component<
  { children: ReactNode; pathname: string },
  { error: Error | null }
> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidUpdate(
    previous: Readonly<{ children: ReactNode; pathname: string }>,
  ) {
    if (previous.pathname !== this.props.pathname && this.state.error)
      this.setState({ error: null })
  }
  componentDidCatch(error: Error, info: import("react").ErrorInfo) {
    console.error(
      "Jardim route startup",
      location.pathname,
      error,
      info.componentStack,
    )
  }

  render() {
    return this.state.error ? (
      <Failure message={this.state.error.message} />
    ) : (
      this.props.children
    )
  }
}
function Failure({ message }: { message: string }) {
  return (
    <main role="alert" className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-xl font-semibold">Não foi possível abrir o Jardim</h1>
      <p className="break-words text-sm text-muted-foreground">{message}</p>
      <button
        className="rounded-full bg-primary px-5 py-3 text-primary-foreground"
        onClick={() => location.reload()}
      >
        Tentar novamente
      </button>
    </main>
  )
}
export function OriginalShell({ children }: { children: ReactNode }) {
  const capability = useBackendCapability()
  const authenticated = !capability.isError && capability.data?.session === "authenticated"
  const pathname = useRouterState({
    select: (state) => (state.resolvedLocation ?? state.location).pathname,
  })
  useEffect(() => {
    let active = true
    Promise.all([
      import("../../web/src/hooks/useTheme"),
      import("../../web/src/hooks/useAccent"),
    ])
      .then(([theme, accent]) => {
        if (!active) return
        theme.initializeTheme()
        accent.initializeAccent()
      })
      .catch((error) => {
        console.error("Jardim appearance initialization", error)
      })
    return () => {
      active = false
    }
  }, [])
  return (
    <ShellBoundary pathname={pathname}>
      <Suspense fallback={<Loading />}>
        <ActivitySourceProvider>
          {capability.data?.session === "anonymous" && <div className="mx-auto max-w-3xl px-4 pt-3"><a href="/auth/login" className="block rounded-xl border border-border bg-card p-3 text-sm text-primary">Entrar para acessar suas memórias</a></div>}
          <Shell enableBrowserServices={authenticated}>{children}</Shell>
        </ActivitySourceProvider>
      </Suspense>
    </ShellBoundary>
  )
}
function Loading() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 15000)
    return () => clearTimeout(timer)
  }, [])
  return slow ? (
    <Failure message="A inicialização está demorando mais que o esperado." />
  ) : (
    <main aria-busy="true" className="mx-auto min-h-dvh max-w-3xl space-y-4 p-4">
      <header className="space-y-1 py-4">
        <p className="text-xs font-medium uppercase tracking-widest text-primary">Jardim</p>
        <h1 className="font-serif text-[clamp(2.25rem,7vw,2.75rem)] font-semibold leading-[1.12] tracking-[-.045em]">O jardim do Rod</h1>
      </header>
      <div className="h-12 motion-safe:animate-pulse rounded-2xl bg-muted" />
      <div className="h-48 motion-safe:animate-pulse rounded-3xl bg-muted" />
      <span className="sr-only">Carregando Jardim</span>
    </main>
  )
}
