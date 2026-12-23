import {
  ArrowRight,
  GitBranch,
  GitCommitHorizontal,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  Lock,
  UserRound,
} from "lucide-react";

interface GitHubMetadataProps {
  kind: "commit" | "pull" | "repository";
  url: string;
  author?: string;
  date?: string;
  sha?: string;
  state?: string;
  draft?: boolean;
  head?: string;
  base?: string;
  branch?: string;
  private?: boolean;
}

const stateStyles = {
  merged: {
    label: "Mesclado",
    icon: GitMerge,
    className:
      "bg-purple-500/10 text-purple-700 [[data-theme=dark]_&]:text-purple-300",
  },
  open: {
    label: "Aberto",
    icon: GitPullRequest,
    className:
      "bg-green-500/10 text-green-700 [[data-theme=dark]_&]:text-green-300",
  },
  closed: {
    label: "Fechado",
    icon: GitPullRequestClosed,
    className: "bg-red-500/10 text-red-700 [[data-theme=dark]_&]:text-red-300",
  },
  draft: {
    label: "Rascunho",
    icon: GitPullRequest,
    className: "bg-muted text-muted-foreground",
  },
} as const;

function resolveState(state?: string, draft?: boolean) {
  if (state === "merged") return stateStyles.merged;
  if (state === "closed") return stateStyles.closed;
  if (draft) return stateStyles.draft;
  if (state === "open") return stateStyles.open;

  return undefined;
}

function repositoryLabel(url: string) {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split("/").filter(Boolean);

    if (segments.length < 2) return undefined;

    const repository = segments.slice(0, 2).join("/");

    return segments[2] === "pull" && segments[3]
      ? `${repository} · #${segments[3]}`
      : repository;
  } catch {
    return undefined;
  }
}

function formatDate(date?: string) {
  if (!date || Number.isNaN(Date.parse(date))) {
    return undefined;
  }

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
  }).format(new Date(date));
}

export function GitHubMetadata(props: GitHubMetadataProps) {
  const status = resolveState(props.state, props.draft);
  const StatusIcon = status?.icon;
  const repository = repositoryLabel(props.url);
  const date = formatDate(props.date);

  return (
    <section
      aria-label="Metadados do GitHub"
      className="not-prose min-w-0 space-y-3 font-sans"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {status && StatusIcon && (
          <span
            className={`inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium ${status.className}`}
          >
            <StatusIcon aria-hidden="true" className="size-3.5" />
            {status.label}
          </span>
        )}

        {props.private && (
          <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
            <Lock className="size-3" aria-hidden="true" />
            Privado
          </span>
        )}

        {repository && (
          <span className="min-w-0 break-all text-xs text-muted-foreground">
            {repository}
          </span>
        )}
      </div>

      {(props.head || props.base || props.branch) && (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {props.head && (
            <span
              title={props.head}
              className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md border border-border bg-muted/60 px-2 py-1.5 font-mono text-xs"
            >
              <GitBranch
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="truncate">{props.head}</span>
            </span>
          )}

          {props.head && props.base && (
            <ArrowRight
              aria-label="para"
              className="size-3.5 shrink-0 text-muted-foreground"
            />
          )}

          {(props.base || props.branch) && (
            <span
              title={props.base || props.branch}
              className="max-w-full truncate rounded-md border border-border bg-muted/60 px-2 py-1.5 font-mono text-xs"
            >
              {props.base || props.branch}
            </span>
          )}
        </div>
      )}

      {(props.author || date || props.sha) && (
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
          {props.author && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <UserRound className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{props.author}</span>
            </span>
          )}

          {date && <time dateTime={props.date}>{date}</time>}

          {props.sha && (
            <span
              title={props.sha}
              className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-1 font-mono tabular-nums"
            >
              <GitCommitHorizontal className="size-3.5" aria-hidden="true" />
              {props.sha.slice(0, 7)}
            </span>
          )}
        </div>
      )}
    </section>
  );
}
