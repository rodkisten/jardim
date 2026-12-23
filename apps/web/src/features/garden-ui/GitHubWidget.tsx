import { GitHubChangeSummary } from "./github/GitHubChangeSummary";
import { GitHubChecks } from "./github/GitHubChecks";
import { GitHubFileChange } from "./github/GitHubFileChange";
import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  Clock3,
  ExternalLink,
  GitCommitHorizontal,
  GitPullRequest,
  GitBranch,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "../../components/ui/sheet";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../components/ui/popover";
import type { GardenBlock } from "./schema";

type Block = Extract<GardenBlock, { type: "github" }>;
type FileChange = {
  filename: string;
  additions: number;
  deletions: number;
  patch: string | null;
};
type Data = {
  title?: string;
  description?: string;
  author?: string;
  date?: string;
  sha?: string;
  state?: string;
  draft?: boolean;
  head?: string;
  base?: string;
  branch?: string;
  private?: boolean;
  additions?: number;
  deletions?: number;
  changedFiles?: number;
  checks?: { name: string; status: string; conclusion: string | null }[];
  files?: FileChange[];
};

const cache = new Map<string, { data: Data; expires: number }>();
const pending = new Map<string, Promise<Data>>();
const queue: { key: string; run: () => void }[] = [];
let running = 0;
let preloadBudget = 12;
let budgetWindow = Date.now();
let cooldownUntil = 0;

function drain() {
  while (running < 2 && queue.length) {
    running++;
    queue.shift()!.run();
  }
}

function loadPreview(
  block: Block,
  priority: boolean,
  force: boolean,
): Promise<Data> {
  const key = block.kind + ":" + block.url;
  const existing = pending.get(key);
  if (existing) {
    if (priority) {
      const index = queue.findIndex((item) => item.key === key);
      if (index > 0) queue.unshift(queue.splice(index, 1)[0]);
    }
    return existing;
  }
  const cached = cache.get(key);
  if (!force && cached && cached.expires > Date.now())
    return Promise.resolve(cached.data);
  if (Date.now() - budgetWindow >= 120000) {
    preloadBudget = 12;
    budgetWindow = Date.now();
  }
  if (Date.now() < cooldownUntil) {
    if (cached) return Promise.resolve(cached.data);
    return Promise.reject(
      new Error(
        "Limite do GitHub atingido. Tente novamente em alguns minutos.",
      ),
    );
  }
  if (!priority && preloadBudget <= 0)
    return Promise.reject(new Error("Preload adiado"));
  if (!priority) preloadBudget--;
  const promise = new Promise<Data>((resolve, reject) => {
    const run = () => {
      if (Date.now() < cooldownUntil) {
        pending.delete(key);
        running--;
        queueMicrotask(drain);
        if (cached) resolve(cached.data);
        else
          reject(
            new Error(
              "Limite do GitHub atingido. Tente novamente em alguns minutos.",
            ),
          );
        return;
      }
      const query = new URLSearchParams({ url: block.url, kind: block.kind });
      fetch(`/v2/github-preview?${query}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(25000),
      })
        .then(async (response) => {
          if (!response.ok) {
            if (response.status === 429) {
              const retry = response.headers.get("Retry-After");
              const seconds =
                retry && /^\d+$/.test(retry)
                  ? Number(retry)
                  : retry && Number.isFinite(Date.parse(retry))
                    ? Math.ceil((Date.parse(retry) - Date.now()) / 1000)
                    : 120;
              cooldownUntil = Math.max(
                cooldownUntil,
                Date.now() + Math.max(60, seconds) * 1000,
              );
              if (cached) {
                resolve(cached.data);
                return;
              }
            }
            const body = (await response.json().catch(() => null)) as {
              category?: string;
            } | null;
            const categories: Record<string, string> = {
              timeout: "Tempo limite excedido",
              network: "Falha de conexão externa",
              invalid_response: "Resposta externa inválida",
            };
            throw new Error(
              `${body?.category ? (categories[body.category] ?? "Falha ao carregar GitHub") : "Falha ao carregar GitHub"} (HTTP ${response.status}).`,
            );
          }
          const result = (await response.json()) as { data?: Data };
          if (!result.data) throw new Error("Resposta inválida do GitHub.");
          if (cache.size >= 64) cache.delete(cache.keys().next().value!);
          cache.set(key, { data: result.data, expires: Date.now() + 120000 });
          resolve(result.data);
        })
        .catch(reject)
        .finally(() => {
          pending.delete(key);
          running--;
          drain();
        });
    };
    if (priority) queue.unshift({ key, run });
    else queue.push({ key, run });
  });
  pending.set(key, promise);
  drain();
  return promise;
}

export function GitHubWidget({
  block,
  label,
}: {
  block: Block;
  label?: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [near, setNear] = useState(false);
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(false);
  const [copied, setCopied] = useState(false);
  const active = open || preview;

  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const lastAttempt = useRef(0);
  const description =
    block.kind === "commit" && data?.description
      ? data.description.split("\n")[0].trim() === data.title?.trim()
        ? data.description.split("\n").slice(1).join("\n").trim()
        : data.description
      : data?.description;

  const checks = data?.checks ?? [];
  const checkState = checks.some(
    (check) =>
      check.conclusion === "failure" || check.conclusion === "timed_out",
  )
    ? "failure"
    : checks.some((check) => check.status !== "completed")
      ? "pending"
      : checks.length && checks.every((check) => check.conclusion === "success")
        ? "success"
        : null;
  const labels = {
    commit: "Commit",
    pull: "Pull request",
    repository: "Repositório",
  };
  const Icon =
    block.kind === "commit"
      ? GitCommitHorizontal
      : block.kind === "pull"
        ? GitPullRequest
        : GitBranch;

  useEffect(() => {
    if (!near && !active) return;
    let cancelled = false;
    setError("");
    const force = attempt !== lastAttempt.current;
    lastAttempt.current = attempt;
    loadPreview(block, active, force)
      .then((value) => {
        if (!cancelled) setData(value);
      })
      .catch((cause: unknown) => {
        if (!cancelled && active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar os detalhes.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [near, active, block.url, block.kind, attempt]);

  useEffect(() => {
    const element = trigger.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <Popover open={preview} onOpenChange={setPreview}>
        <PopoverTrigger asChild>
          <button
            ref={trigger}
            type="button"
            className="not-prose inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-muted/40 px-1.5 py-0.5 align-baseline text-left text-card-foreground transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="min-w-0">
              <span className="break-words text-sm font-medium">
                {label && !label.startsWith("https://github.com/")
                  ? label
                  : block.kind === "commit"
                    ? block.url.split("/").pop()?.slice(0, 7)
                    : block.kind === "pull"
                      ? "#" + block.url.split("/").pop()
                      : block.url.split("/").pop()}
              </span>
            </span>
            {checkState === "success" && (
              <CheckCircle2
                className="size-3.5 shrink-0 text-green-500"
                aria-label="Checks aprovados"
              />
            )}
            {checkState === "failure" && (
              <CircleAlert
                className="size-3.5 shrink-0 text-red-500"
                aria-label="Checks com falha"
              />
            )}
            {checkState === "pending" && (
              <Clock3
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-label="Checks pendentes"
              />
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={8}
          className="w-[360px] max-w-[calc(100vw-2rem)] space-y-3 rounded-xl border border-border bg-popover p-4 text-sm shadow-xl"
        >
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Icon className="size-4 text-muted-foreground" />
            {labels[block.kind]}
          </div>
          {!data && !error && (
            <div
              role="status"
              aria-label="Carregando detalhes"
              className="space-y-2"
            >
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          {data && (
            <>
              <p className="font-semibold break-words">{data.title}</p>
              <p className="text-xs text-muted-foreground">
                {data.author}
                {data.date
                  ? ` · ${new Date(data.date).toLocaleDateString("pt-BR")}`
                  : ""}
              </p>
              {data.sha && (
                <button
                  type="button"
                  className="rounded-md border px-2 py-1 font-mono text-xs"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(data.sha!);
                      setCopied(true);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? "SHA copiado" : `Copiar ${data.sha.slice(0, 7)}`}
                </button>
              )}
              {data.branch && (
                <p className="text-xs text-muted-foreground">
                  Branch: {data.branch}
                </p>
              )}
              {data.description && block.kind === "repository" && (
                <p className="text-xs text-muted-foreground">
                  {data.description}
                </p>
              )}
              {data.state && (
                <p className="text-xs">
                  {data.draft
                    ? "Rascunho"
                    : data.state === "merged"
                      ? "Mesclado"
                      : data.state === "open"
                        ? "Aberto"
                        : "Fechado"}
                </p>
              )}
              <GitHubChangeSummary
                files={data.changedFiles}
                additions={data.additions}
                deletions={data.deletions}
                compact
              />
              <GitHubChecks checks={data.checks} compact />
            </>
          )}
          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            <button
              type="button"
              className="min-h-10 rounded-md bg-muted px-3 text-foreground hover:bg-accent"
              onClick={() => {
                if (error) setAttempt((value) => value + 1);
                else {
                  setOpen(true);
                  setPreview(false);
                }
              }}
            >
              {error ? "Tentar novamente" : "Ver detalhes"}
            </button>
            <a
              href={block.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs"
            >
              GitHub <ExternalLink className="size-3" />
            </a>
          </div>
        </PopoverContent>
      </Popover>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto flex max-h-[94dvh] max-w-4xl flex-col gap-0 overflow-hidden rounded-t-2xl border-border bg-background font-sans [&>button]:focus:ring-neutral-400"
        >
          <SheetHeader className="shrink-0 border-b border-border bg-background px-4 pb-3 pt-4 text-left">
            <SheetTitle className="pr-10 font-sans text-base font-semibold leading-snug tracking-tight">
              {data?.title || labels[block.kind]}
            </SheetTitle>
            <SheetDescription>GitHub · {labels[block.kind]}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 pb-4 pt-3 text-sm sm:px-5">
            {!data && !error && (
              <p role="status" className="text-muted-foreground">
                Carregando detalhes…
              </p>
            )}
            {error && (
              <p role="alert" className="text-muted-foreground">
                {error}
              </p>
            )}
            {data && (
              <>
                <p className="text-muted-foreground">
                  {[
                    data.author,
                    data.date && !Number.isNaN(Date.parse(data.date))
                      ? new Date(data.date).toLocaleString("pt-BR")
                      : undefined,
                    data.sha?.slice(0, 7),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {data.state && (
                  <p>
                    {data.draft ? "Rascunho · " : ""}
                    {data.state === "open"
                      ? "Aberto"
                      : data.state === "merged"
                        ? "Mesclado"
                        : "Fechado"}
                  </p>
                )}
                {data.head && (
                  <p className="break-all text-muted-foreground">
                    {data.head} → {data.base}
                  </p>
                )}
                {data.branch && (
                  <p className="text-muted-foreground">
                    Branch principal: {data.branch}
                  </p>
                )}
                {description && (
                  <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                )}
                <GitHubChangeSummary
                  files={data.changedFiles}
                  additions={data.additions}
                  deletions={data.deletions}
                />
                <GitHubChecks checks={data.checks} />

                {!!data.files?.length && (
                  <section className="min-w-0 space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <h3 className="font-sans text-xs font-medium text-muted-foreground">
                        Arquivos alterados
                      </h3>
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {data.files.length}
                      </span>
                    </div>

                    {data.files.map((file) => (
                      <GitHubFileChange key={file.filename} file={file} />
                    ))}
                  </section>
                )}
              </>
            )}
          </div>
          <footer className="shrink-0 border-t border-border bg-background px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <a
              href={block.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
            >
              Abrir no GitHub
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          </footer>
        </SheetContent>
      </Sheet>
    </>
  );
}
