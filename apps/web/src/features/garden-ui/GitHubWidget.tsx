import { useEffect, useState } from "react";
import { ExternalLink, GitCommitHorizontal, GitPullRequest, GitBranch } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "../../components/ui/sheet";
import type { GardenBlock } from "./schema";

type Block = Extract<GardenBlock, { type: "github" }>;
type FileChange = { filename: string; additions: number; deletions: number; patch: string | null };
type Data = { title?: string; description?: string; author?: string; date?: string; sha?: string; state?: string; draft?: boolean; head?: string; base?: string; branch?: string; private?: boolean; additions?: number; deletions?: number; changedFiles?: number; checks?: { name: string; status: string; conclusion: string | null }[]; files?: FileChange[] };

export function GitHubWidget({ block }: { block: Block }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");
  const labels = { commit: "Commit", pull: "Pull request", repository: "Repositório" };
  const Icon = block.kind === "commit" ? GitCommitHorizontal : block.kind === "pull" ? GitPullRequest : GitBranch;

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setData(undefined);
    setError("");
    const query = new URLSearchParams({ url: block.url, kind: block.kind });
    fetch(`/v2/github-preview?${query}`, { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Não foi possível carregar os detalhes.");
        return response.json() as Promise<{ data: Data }>;
      })
      .then((result) => setData(result.data))
      .catch(() => { if (!controller.signal.aborted) setError("Não foi possível carregar os detalhes. Abra o link no GitHub."); });
    return () => controller.abort();
  }, [open, block.url, block.kind]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button type="button" className="not-prose inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-left text-card-foreground transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
          <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">GitHub · {labels[block.kind]}</span>
            <span className="block truncate text-sm font-medium">{block.url.replace(/^https:\/\/github\.com\//, "").replace(/(\/commit\/)([a-f0-9]{7})[a-f0-9]+/i, "$1$2")}</span>
          </span>
          <span aria-hidden="true">›</span>
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-h-[85dvh] max-w-3xl overflow-y-auto rounded-t-2xl">
        <SheetHeader>
          <SheetTitle>{data?.title || labels[block.kind]}</SheetTitle>
          <SheetDescription>GitHub · {labels[block.kind]}</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4 pb-6 text-sm">
          {!data && !error && <p role="status" className="text-muted-foreground">Carregando detalhes…</p>}
          {error && <p role="alert" className="text-muted-foreground">{error}</p>}
          {data && (
            <>
              <p className="text-muted-foreground">
                {[data.author, data.date && !Number.isNaN(Date.parse(data.date)) ? new Date(data.date).toLocaleString("pt-BR") : undefined, data.sha?.slice(0, 7)].filter(Boolean).join(" · ")}
              </p>
              {data.state && <p>{data.draft ? "Rascunho · " : ""}{data.state === "open" ? "Aberto" : data.state === "merged" ? "Mesclado" : "Fechado"}</p>}
              {data.head && <p className="break-all text-muted-foreground">{data.head} → {data.base}</p>}
              {data.branch && <p className="text-muted-foreground">Branch principal: {data.branch}</p>}
              {data.description && <p className="whitespace-pre-wrap break-words">{data.description}</p>}
              {data.changedFiles != null && <p>{data.changedFiles} arquivos alterados · +{data.additions} −{data.deletions}</p>}
              {!!data.checks?.length && (
                <section className="space-y-2 rounded-lg border border-border p-3">
                  <h3 className="font-medium">Checks</h3>
                  {data.checks.map((check, index) => (
                    <div key={index} className="flex items-center justify-between gap-3">
                      <span className="min-w-0 break-words">{check.name}</span>
                      <span className={check.conclusion === "success" ? "text-green-500" : check.conclusion === "failure" ? "text-red-500" : "text-muted-foreground"}>
                        {check.conclusion ?? check.status}
                      </span>
                    </div>
                  ))}
                </section>
              )}
              {data.files?.map((file) => (
                <details key={file.filename} className="rounded-lg border border-border">
                  <summary className="cursor-pointer break-all p-3">{file.filename} <span className="text-muted-foreground">+{file.additions} −{file.deletions}</span></summary>
                  {file.patch ? <pre className="overflow-x-auto border-t border-border p-3 text-xs"><code className="block min-w-max">{file.patch.split("\n").map((line, index) => (
  <span key={index} className={`block whitespace-pre px-2 ${line.startsWith("@@") ? "bg-muted text-muted-foreground" : line.startsWith("+") && !line.startsWith("+++") ? "bg-green-500/10 text-green-600 dark:text-green-400" : line.startsWith("-") && !line.startsWith("---") ? "bg-red-500/10 text-red-600 dark:text-red-400" : ""}`}>{line || " "}</span>
))}</code></pre> : <p className="p-3 text-muted-foreground">Diff indisponível para este arquivo.</p>}
                </details>
              ))}
            </>
          )}
          <a href={block.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-primary-foreground">
            Abrir no GitHub <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </div>
      </SheetContent>
    </Sheet>
  );
}


