import { RefreshCw, ShieldCheck } from "lucide-react";
import { GardenPageHeader } from "@rodkisten/girassol/react";
import { Button } from "../../../components/ui/button";
import { isPreview } from "../../../utils/preview";

export function ActivityHeader({ refresh, fetching }: { refresh: () => void; fetching: boolean }) {
  return (
    <div className="space-y-2">
      <GardenPageHeader
        title="Atividades"
        category="Observatório digital"
        description="Buscas, páginas e histórico capturados pelo Jardim. Revise as origens e duplicações."
        actions={<Button variant="outline" size="icon" aria-label="Atualizar capturas" onClick={refresh} disabled={isPreview || fetching}><RefreshCw className={`size-4 ${fetching ? "motion-safe:animate-spin" : ""}`} /></Button>}
      />
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
        Arquivo privado · separado da timeline
      </p>
    </div>
  );
}
