import { CheckCircle2, CircleAlert, CircleDashed, Clock3 } from "lucide-react";

interface GitHubCheck {
  name: string;
  status: string;
  conclusion: string | null;
}

interface GitHubChecksProps {
  checks?: GitHubCheck[];
  compact?: boolean;
}

function checkPresentation(check: GitHubCheck) {
  if (check.status !== "completed") {
    return {
      Icon: Clock3,
      label: "Em andamento",
      color: "text-muted-foreground",
    };
  }

  switch (check.conclusion) {
    case "success":
      return {
        Icon: CheckCircle2,
        label: "Aprovado",
        color: "text-green-500",
      };

    case "failure":
    case "timed_out":
    case "action_required":
    case "startup_failure":
      return {
        Icon: CircleAlert,
        label: "Falhou",
        color: "text-red-500",
      };

    default:
      return {
        Icon: CircleDashed,
        label: check.conclusion ?? "Concluído",
        color: "text-muted-foreground",
      };
  }
}

export function GitHubChecks({
  checks = [],
  compact = false,
}: GitHubChecksProps) {
  if (!checks.length) return null;

  const passed = checks.filter(
    (check) => check.conclusion === "success",
  ).length;

  const visible = compact ? checks.slice(0, 4) : checks;

  return (
    <section className="space-y-2 rounded-xl border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold">Checks</h3>

        <span className="text-[11px] tabular-nums text-muted-foreground">
          {passed}/{checks.length} aprovados
        </span>
      </div>

      <div className="divide-y divide-border">
        {visible.map((check, index) => {
          const { Icon, label, color } = checkPresentation(check);

          return (
            <div
              key={`${check.name}:${index}`}
              className="flex min-h-9 items-center gap-2 py-1.5"
            >
              <Icon
                aria-hidden="true"
                className={`size-3.5 shrink-0 ${color}`}
              />

              <span
                title={check.name}
                className="min-w-0 flex-1 truncate text-xs"
              >
                {check.name}
              </span>

              <span className={`shrink-0 text-[10px] ${color}`}>{label}</span>
            </div>
          );
        })}
      </div>

      {compact && checks.length > visible.length && (
        <p className="text-[11px] text-muted-foreground">
          +{checks.length - visible.length} checks
        </p>
      )}
    </section>
  );
}
