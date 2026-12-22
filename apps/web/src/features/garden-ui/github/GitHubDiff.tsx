import { Check, Copy, WrapText } from "lucide-react";
import { Button } from "../../../components/ui/button";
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
    <section className="min-w-0 overflow-hidden bg-background">
      <div className="flex min-w-0 items-center gap-1 border-b border-border bg-muted/30 px-2 py-1">
        <span className="min-w-0 flex-1 px-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          Unified diff
        </span>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Alternar quebra de linha"
          aria-pressed={wrap}
          onClick={() => setWrap((value) => !value)}
          className="h-8 gap-1.5 px-2 text-xs"
        >
          <WrapText className="size-3.5" />
          <span className="hidden sm:inline">
            {wrap ? "Sem quebra" : "Quebrar"}
          </span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Copiar diff"
          onClick={() => void copyPatch()}
          className="h-8 gap-1.5 px-2 text-xs"
        >
          {copied ? (
            <Check className="size-3.5 text-green-500" />
          ) : (
            <Copy className="size-3.5" />
          )}
          {copied ? "Copiado" : "Copiar"}
        </Button>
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
