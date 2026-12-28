
"use client";

import {
  Component,
  Fragment,
  type ErrorInfo,
  type ReactNode,
} from "react";

interface StartupBoundaryProps {
  children: ReactNode;
  homeHref?: string;
  showErrorDetails?: boolean;
  onError?: (
    error: Error,
    info: ErrorInfo,
  ) => void | Promise<void>;
}

interface StartupBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
  recoveryAttempt: number;
}

function resolveErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message || "Erro desconhecido.";
  }

  if (typeof error === "string") {
    return error;
  }

  return "Erro desconhecido.";
}

function normalizeError(error: unknown): Error {
  return error instanceof Error
    ? error
    : new Error(resolveErrorMessage(error));
}

function reportMonitoringFailure(error: unknown) {
  console.error(
    "[StartupBoundary] Falha ao reportar erro:",
    error,
  );
}

interface StartupRecoveryProps {
  errorMessage: string | null;
  recoveryAttempt: number;
  homeHref: string;
  showErrorDetails: boolean;
  onRetry: () => void;
  onReload: () => void;
}

function StartupRecovery({
  errorMessage,
  recoveryAttempt,
  homeHref,
  showErrorDetails,
  onRetry,
  onReload,
}: StartupRecoveryProps) {
  const canRetry = recoveryAttempt < 1;

  return (
    <main
      className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-12"
    >
      <section
        aria-labelledby="startup-error-title"
        className="space-y-6 rounded-3xl border border-border bg-card p-6 shadow-sm"
      >
        <div role="alert" className="space-y-3">
          <div
            aria-hidden="true"
            className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-6"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4" />
              <path d="M12 16h.01" />
            </svg>
          </div>

          <p className="jardim-eyebrow text-muted-foreground">
            Recuperação do Jardim
          </p>

          <h1
            id="startup-error-title"
            className="jardim-editorial text-2xl text-foreground"
          >
            Não foi possível abrir o Jardim
          </h1>

          <p className="text-sm leading-relaxed text-muted-foreground">
            Ocorreu um problema inesperado. Você pode
            tentar abrir o Jardim novamente.
          </p>
        </div>

        <div className="rounded-xl border border-border/60 bg-muted/50 p-3">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Nenhum procedimento de limpeza de dados
            foi iniciado por esta tela de recuperação.
          </p>
        </div>

        {showErrorDetails && errorMessage && (
          <details className="rounded-xl border border-border">
            <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted-foreground">
              Detalhes técnicos
            </summary>

            <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all border-t border-border p-3 text-xs text-muted-foreground">
              {errorMessage}
            </pre>
          </details>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={canRetry ? onRetry : onReload}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {canRetry
              ? "Tentar novamente"
              : "Recarregar o Jardim"}
          </button>

          {canRetry && (
            <button
              type="button"
              onClick={onReload}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-border px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Recarregar página
            </button>
          )}

          <a
            href={homeHref}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full px-5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Voltar ao início
          </a>
        </div>
      </section>
    </main>
  );
}

/**
 * Last-resort client-side React error boundary.
 *
 * Provides recovery without depending on application
 * providers, router context or monitoring services.
 *
 * Does not handle SSR failures or errors occurring
 * before React mounts.
 */
export class StartupBoundary extends Component<
  StartupBoundaryProps,
  StartupBoundaryState
> {
  override state: StartupBoundaryState = {
    hasError: false,
    errorMessage: null,
    recoveryAttempt: 0,
  };

  static getDerivedStateFromError(
    error: unknown,
  ): Partial<StartupBoundaryState> {
    return {
      hasError: true,
      errorMessage: resolveErrorMessage(error),
    };
  }

  override componentDidCatch(
    error: Error,
    info: ErrorInfo,
  ) {
    const normalizedError = normalizeError(error);

    console.error(
      "[StartupBoundary] Falha crítica no Jardim:",
      normalizedError,
      info.componentStack,
    );

    this.reportError(normalizedError, info);
  }

  private reportError(
    error: Error,
    info: ErrorInfo,
  ) {
    const { onError } = this.props;

    if (!onError) {
      return;
    }

    try {
      void Promise.resolve(
        onError(error, info),
      ).catch(reportMonitoringFailure);
    } catch (reportingError) {
      reportMonitoringFailure(reportingError);
    }
  }

  private handleRetry = () => {
    this.setState((state) => ({
      hasError: false,
      errorMessage: null,
      recoveryAttempt: state.recoveryAttempt + 1,
    }));
  };

  private handleReload = () => {
    window.location.reload();
  };

  override render() {
    const {
      hasError,
      errorMessage,
      recoveryAttempt,
    } = this.state;

    if (!hasError) {
      return (
        <Fragment key={recoveryAttempt}>
          {this.props.children}
        </Fragment>
      );
    }

    return (
      <StartupRecovery
        errorMessage={errorMessage}
        recoveryAttempt={recoveryAttempt}
        homeHref={this.props.homeHref ?? "/"}
        showErrorDetails={
          this.props.showErrorDetails ?? false
        }
        onRetry={this.handleRetry}
        onReload={this.handleReload}
      />
    );
  }
}
