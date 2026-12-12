import { useMemo, type ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Cloud,
  CloudOff,
  Info,
} from "lucide-react";
import { Card } from "../../components/ui/card";
import { renderMarkdown } from "../../utils/markdown-engine";

export const format = (value: number) =>
  value.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
export const colors = [
  "var(--primary)",
  "var(--chart-2, #498b7a)",
  "var(--chart-3, #a575ce)",
  "var(--chart-4, #ce8055)",
  "var(--chart-5, #6699c8)",
];

export function MarkdownText({ source }: { source: string }) {
  const html = useMemo(
    () =>
      renderMarkdown(source.replaceAll("<", "&lt;").replaceAll(">", "&gt;")),
    [source],
  );
  return (
    <div
      className="garden-ui-copy break-words"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export type Tone = "info" | "success" | "warning" | "error" | "pending";
export const toneLabel = {
  info: "Informação",
  success: "Concluído",
  warning: "Atenção",
  error: "Falha",
  pending: "Pendente",
};
export const toneIcon = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
  pending: CircleHelp,
};

export function Frame({
  title,
  icon,
  tone,
  children,
}: {
  title?: string;
  icon?: ReactNode;
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <Card className="not-prose garden-ui-card" data-tone={tone}>
      {title && (
        <div className="garden-ui-header">
          {icon}
          {title}
        </div>
      )}
      <div className="garden-ui-content">{children}</div>
    </Card>
  );
}
export function SyncStatus({
  error,
  status,
}: {
  error: string;
  status: string;
}) {
  if (!error && !status) return null;
  const Icon = error
    ? AlertCircle
    : status === "Sincronizado"
      ? Cloud
      : status === "Neste dispositivo"
        ? CloudOff
        : Info;
  return (
    <div
      className="garden-ui-status"
      data-tone={error ? "error" : undefined}
      role={error ? "alert" : "status"}
    >
      <Icon aria-hidden="true" />
      <span className={error ? "garden-ui-error" : undefined}>
        {error || status}
      </span>
    </div>
  );
}
