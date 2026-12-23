import {
  Check,
  ChevronsUpDown,
  Copy,
  Download,
  LoaderCircle,
  WrapText,
} from "lucide-react";
import { Component, lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { ErrorInfo, ReactNode } from "react";

import {
  CodeBlock,
  CodeBlockAction,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "../../../components/ui/code-block";

import { preloadPierreDiff } from "./pierre-preload";

export { preloadPierreDiff } from "./pierre-preload";

import type { PierreRevisionPair } from "./PierreDiff";

type DiffMode = "unified" | "split";

interface GitHubDiffProps {
  revisions?: PierreRevisionPair;
  contextLoading?: boolean;
  contextError?: string;
  onLoadContext?: () => void;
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

const Renderer = lazy(preloadPierreDiff);

function RawDiff({ patch, wrap }: { patch: string; wrap: boolean }) {
  return (
    <pre
      className={
        wrap
          ? "m-0 whitespace-pre-wrap break-all p-3 font-mono text-xs leading-relaxed"
          : "m-0 overflow-x-auto whitespace-pre p-3 font-mono text-xs leading-relaxed"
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

export function GitHubDiff({
  patch,
  filename,
  revisions,
  contextLoading = false,
  contextError,
  onLoadContext,
}: GitHubDiffProps) {
  const [expandContext, setExpandContext] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [mode, setMode] = useState<DiffMode>("unified");

  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );

  useEffect(() => {
    if (copyState === "idle") return;

    const timer = window.setTimeout(() => setCopyState("idle"), 1800);

    return () => window.clearTimeout(timer);
  }, [copyState]);

  const normalized = useMemo(
    () => normalizePatch(patch, filename),
    [patch, filename],
  );

  const fallback = <RawDiff patch={patch} wrap={wrap} />;

  async function copyPatch() {
    try {
      await navigator.clipboard.writeText(normalized);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  function downloadPatch() {
    const blob = new Blob([normalized], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `${filename.split("/").pop() || "change"}.patch`;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <CodeBlock className="rounded-none">
      <CodeBlockHeader>
        <CodeBlockTitle>
          <div
            role="group"
            aria-label="Visualização do diff"
            className="inline-flex rounded-md bg-black/5 p-0.5 [[data-theme=dark]_&]:bg-white/5"
          >
            {(["unified", "split"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className="min-h-10 rounded px-2.5 text-[11px] font-medium text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
              >
                {value === "unified" ? "Unified" : "Split"}
              </button>
            ))}
          </div>
        </CodeBlockTitle>

        <CodeBlockActions>
          {onLoadContext && (
            <CodeBlockAction
              aria-label="Carregar ou expandir contexto"
              aria-pressed={expandContext}
              title={
                revisions
                  ? "Expandir ou recolher todas as linhas"
                  : "Carregar contexto completo"
              }
              onClick={() => {
                if (contextLoading) return;

                if (!revisions) {
                  onLoadContext();
                  return;
                }

                setExpandContext((value) => !value);
              }}
            >
              {contextLoading ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <ChevronsUpDown className="size-4" />
              )}
            </CodeBlockAction>
          )}
          <CodeBlockAction
            aria-label="Alternar quebra de linha"
            aria-pressed={wrap}
            title="Quebra de linha"
            onClick={() => setWrap((value) => !value)}
          >
            <WrapText className="size-4" />
          </CodeBlockAction>

          <CodeBlockAction
            aria-label="Baixar diff"
            title="Baixar patch"
            onClick={downloadPatch}
          >
            <Download className="size-4" />
          </CodeBlockAction>

          <CodeBlockAction
            aria-label="Copiar diff"
            title="Copiar patch"
            onClick={() => void copyPatch()}
          >
            {copyState === "copied" ? (
              <Check className="size-4 text-green-500" />
            ) : (
              <Copy className="size-4" />
            )}
          </CodeBlockAction>
        </CodeBlockActions>
      </CodeBlockHeader>

      <span role="status" className="sr-only">
        {copyState === "copied"
          ? "Diff copiado"
          : copyState === "failed"
            ? "Não foi possível copiar"
            : ""}
      </span>

      {contextError && (
        <p
          role="alert"
          className="border-b border-border px-3 py-2 text-xs text-muted-foreground"
        >
          {contextError}
        </p>
      )}

      {revisions && (
        <p className="border-b border-border px-3 py-2 text-[11px] text-muted-foreground">
          Contexto completo disponível. Use os separadores do diff para revelar
          linhas ou o botão para expandir tudo.
        </p>
      )}

      <CodeBlockContent>
        <DiffBoundary key={`${filename}:${mode}`} fallback={fallback}>
          <Suspense fallback={fallback}>
            <Renderer
              patch={normalized}
              wrap={wrap}
              mode={mode}
              revisions={revisions}
              expandContext={expandContext}
            />
          </Suspense>
        </DiffBoundary>
      </CodeBlockContent>
    </CodeBlock>
  );
}
