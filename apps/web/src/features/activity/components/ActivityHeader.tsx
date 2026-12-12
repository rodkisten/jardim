import { RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "../../../components/ui/button";
import { isPreview } from "../../../utils/preview";

export function ActivityHeader({
  refresh,
  fetching,
}: {
  refresh: () => void;
  fetching: boolean;
}) {
  return (
    <header className="relative overflow-hidden rounded-[28px] border border-[var(--jardim-brand-border)] bg-[var(--jardim-brand-soft)] p-5 sm:p-7">
      <div
        className="absolute -right-10 -top-16 size-48 rounded-full border-[28px] border-primary/10"
        aria-hidden="true"
      />
      <div className="relative space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-3 py-1 text-[11px] font-medium text-foreground">
          <ShieldCheck className="size-3.5 text-primary" /> Arquivo privado ·
          separado da timeline
        </div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="jardim-eyebrow text-primary">Observatório digital</p>
            <h1 className="jardim-editorial mt-1 text-3xl leading-tight sm:text-4xl">
              Sua atividade,
              <br />à vista.
            </h1>
          </div>
          <Button
            variant="outline"
            size="icon"
            aria-label="Atualizar capturas"
            onClick={refresh}
            disabled={isPreview || fetching}
          >
            <RefreshCw className={`size-4 ${fetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
        <p className="max-w-md text-sm text-muted-foreground">
          Buscas, páginas e histórico capturados pelo Jardim. Revise o que
          chegou, de onde veio e o que foi descartado como duplicado.
        </p>
      </div>
    </header>
  );
}
