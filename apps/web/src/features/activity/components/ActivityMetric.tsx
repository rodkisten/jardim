import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "../../../components/ui/card";

export function ActivityMetric({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  note: ReactNode;
}) {
  return (
    <Card className="gap-3 rounded-2xl border-border/70 bg-card/90 py-4 shadow-none">
      <CardContent className="space-y-2 px-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{label}</span>
          <Icon className="size-4 text-primary" aria-hidden="true" />
        </div>
        <p className="jardim-editorial text-3xl tabular-nums">{value}</p>
        <p className="text-[11px] text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );
}
