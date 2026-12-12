import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Progress } from "../../components/ui/progress";

import { format, Frame } from "./widget-shared";
export function Metric({
  block,
}: {
  block: {
    title: string;
    value?: number;
    before?: number;
    after?: number;
    unit?: string;
  };
}) {
  const display = (value: number) =>
    format(value) + (block.unit?.trim() ? "\u00a0" + block.unit.trim() : "");
  return (
    <Frame title={block.title}>
      {block.value !== undefined ? (
        <div className="garden-ui-kpi !text-foreground">
          {display(block.value)}
        </div>
      ) : block.before !== undefined && block.after !== undefined ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {[
              ["Antes", block.before],
              ["Depois", block.after],
            ].map(([label, value]) => (
              <div key={label} className="garden-ui-inset flex flex-col gap-2">
                <div className="garden-ui-caption">{label}</div>
                <div className="garden-ui-kpi !text-foreground break-words">
                  {display(Number(value))}
                </div>
                {block.unit === "%" && (
                  <Progress
                    value={Math.max(0, Math.min(100, Number(value)))}
                    aria-label={String(label)}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 garden-ui-caption">
            {block.after < block.before ? (
              <ArrowDownRight className="size-4" aria-hidden="true" />
            ) : (
              <ArrowUpRight className="size-4" aria-hidden="true" />
            )}
            <span>
              Variação:{" "}
              <strong className="text-foreground">
                {block.after > block.before ? "+" : ""}
                {format(block.after - block.before)}{" "}
                {block.unit === "%" ? "p.p." : block.unit}
              </strong>
            </span>
          </div>
        </>
      ) : null}
    </Frame>
  );
}
