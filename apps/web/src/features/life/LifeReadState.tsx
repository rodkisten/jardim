import { Button } from "@rodkisten/girassol/react";
import { AlertCircle } from "lucide-react";

export function LifeLoading({ label, variant = "list" }: {
  label: string;
  variant?: "list" | "grid";
}) {
  return (
    <div role="status" className="space-y-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div aria-hidden="true" className={variant === "grid" ? "grid grid-cols-3 gap-1.5" : "space-y-2"}>
        {[0, 1, 2].map((item) => (
          <div key={item} className={variant === "grid"
            ? "aspect-square rounded-xl bg-muted/50 motion-safe:animate-pulse"
            : "h-24 rounded-2xl bg-muted/50 motion-safe:animate-pulse"} />
        ))}
      </div>
    </div>
  );
}

export function LifeReadError({ label, onRetry }: {
  label: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start gap-2">
        <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <p className="text-sm">{label} Não apague os dados do navegador.</p>
      </div>
      <Button type="button" variant="outline" className="min-h-11" onClick={onRetry}>Tentar novamente</Button>
    </div>
  );
}
