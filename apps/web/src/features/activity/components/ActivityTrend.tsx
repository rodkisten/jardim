import { useMemo } from "react";
import { Badge } from "../../../components/ui/badge";
import { Card, CardContent } from "../../../components/ui/card";
import { activityTrend } from "../lib/formatting";
import type { Overview } from "../lib/types";

export function ActivityTrend({ rows = [] }: { rows?: Overview["last7Days"] }) {
  const trend = useMemo(() => activityTrend(rows), [rows]);
  const maximum = Math.max(1, ...trend.map((day) => day.count));
  return (
    <Card className="gap-3 rounded-2xl py-5 shadow-none">
      <CardContent className="space-y-4 px-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="jardim-eyebrow text-primary">Movimento do arquivo</p>
            <h2 className="jardim-editorial mt-1 text-xl">Últimos 7 dias</h2>
          </div>
          <Badge variant="outline">UTC</Badge>
        </div>
        <div
          className="grid h-32 grid-cols-7 items-end gap-2"
          role="img"
          aria-label="Gráfico de atividades por dia"
        >
          {trend.map((row) => (
            <div
              key={row.day}
              className="flex h-full flex-col items-center justify-end gap-2"
            >
              <span className="text-[10px] tabular-nums text-muted-foreground">
                {row.count || ""}
              </span>
              <div
                className="w-full max-w-9 rounded-t-lg bg-primary/80 transition-[height]"
                style={{
                  height: Math.max(4, (88 * row.count) / maximum) + "px",
                }}
              />
              <span className="text-[10px] text-muted-foreground">
                {new Date(row.day + "T12:00:00Z")
                  .toLocaleDateString("pt-BR", {
                    weekday: "short",
                    timeZone: "UTC",
                  })
                  .replace(".", "")}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
