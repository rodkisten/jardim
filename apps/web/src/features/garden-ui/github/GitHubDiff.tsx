import { Component, lazy, Suspense, useState } from "react";
import type { ErrorInfo, ReactNode } from "react";

interface GitHubDiffProps {
  patch: string;
  filename: string;
}

interface BoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}

class DiffBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn("[garden:pierre]", error, info.componentStack);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

let rendererPromise: ReturnType<typeof importRenderer> | undefined;

function importRenderer() {
  return import("./PierreDiff");
}

export function preloadPierreDiff() {
  rendererPromise ??= importRenderer().catch((error) => {
    rendererPromise = undefined;
    throw error;
  });

  return rendererPromise;
}

const Renderer = lazy(preloadPierreDiff);

function RawDiff({ patch, wrap }: { patch: string; wrap: boolean }) {
  return (
    <pre
      className={
        wrap
          ? "m-0 whitespace-pre-wrap break-all p-3 font-mono text-xs"
          : "m-0 overflow-x-auto whitespace-pre p-3 font-mono text-xs"
      }
    >
      {patch}
    </pre>
  );
}

function normalizePatch(patch: string, filename: string) {
  if (patch.startsWith("diff --git ") || patch.startsWith("--- ")) {
    return patch;
  }

  const safeName = filename.replace(/[\r\n]/g, "");

  return [
    `diff --git a/${safeName} b/${safeName}`,
    `--- a/${safeName}`,
    `+++ b/${safeName}`,
    patch,
  ].join("\n");
}

export function GitHubDiff({ patch, filename }: GitHubDiffProps) {
  const [wrap, setWrap] = useState(false);
  const [copied, setCopied] = useState(false);

  const normalized = normalizePatch(patch, filename);

  const fallback = <RawDiff patch={patch} wrap={wrap} />;

  async function copyPatch() {
    try {
      await navigator.clipboard.writeText(patch);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-lg border border-border bg-background">
      <div className="flex min-w-0 items-center gap-2 border-b border-border px-3 py-2">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
          {filename.split("/").at(-1)}
        </span>

        <button
          type="button"
          aria-pressed={wrap}
          onClick={() => setWrap(!wrap)}
          className="rounded-md px-2 py-1 text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-orange-500"
        >
          {wrap ? "Sem quebra" : "Quebrar"}
        </button>

        <button
          type="button"
          onClick={() => void copyPatch()}
          className="rounded-md px-2 py-1 text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-orange-500"
        >
          {copied ? "Copiado" : "Copiar"}
        </button>
      </div>

      <div className="min-w-0 overflow-x-auto">
        <DiffBoundary key={filename} fallback={fallback}>
          <Suspense fallback={fallback}>
            <Renderer patch={normalized} wrap={wrap} />
          </Suspense>
        </DiffBoundary>
      </div>
    </section>
  );
}
