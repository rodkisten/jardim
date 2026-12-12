import { Component, type ErrorInfo, type ReactNode } from "react";

interface StartupBoundaryProps {
  children: ReactNode;
}

interface StartupBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class StartupBoundary extends Component<
  StartupBoundaryProps,
  StartupBoundaryState
> {
  override state: StartupBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: unknown): StartupBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : null,
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(
      "[StartupBoundary] Falha crítica ao inicializar o Jardim:",
      error,
      info.componentStack,
    );
  }

  private handleReload = () => {
    window.location.reload();
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main
        role="alert"
        className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-12"
      >
        <section className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="space-y-1.5">
            <p className="jardim-eyebrow text-muted-foreground">
              Erro de inicialização
            </p>
            <h1 className="jardim-editorial text-2xl text-foreground">
              Não foi possível abrir o Jardim
            </h1>
            <p className="text-sm text-muted-foreground">
              Suas memórias locais foram preservadas com segurança.
            </p>
          </div>

          {this.state.errorMessage && (
            <pre className="overflow-x-auto rounded-xl bg-muted p-3 text-xs text-muted-foreground">
              {this.state.errorMessage}
            </pre>
          )}

          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Tentar novamente
          </button>
        </section>
      </main>
    );
  }
}
