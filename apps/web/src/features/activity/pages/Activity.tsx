import { CulturalHistory } from "../../cultural-import/CulturalHistory";
import { WifiOff, ShieldCheck } from "lucide-react";
import { useSearch } from "@tanstack/react-router";
import { isPreview } from "../../../utils/preview";
import { useActivityArchive } from "../hooks/useActivityArchive";
import { ActivityHeader } from "../components/ActivityHeader";
import { ActivityMetrics } from "../components/ActivityMetrics";
import { ActivityTrend } from "../components/ActivityTrend";
import { ActivityArchive } from "../components/ActivityArchive";
import { RecentCaptures } from "../components/RecentCaptures";

export function ActivityPage() {
  const filters = useSearch({ from: "/activity" });
  const { overview, archive, items, refresh } = useActivityArchive(filters);
  return (
    <div className="space-y-6 pb-6">
      <ActivityHeader
        refresh={refresh}
        fetching={overview.isFetching || archive.isFetching}
      />
      {isPreview && (
        <div
          role="status"
          className="rounded-xl border border-border bg-muted p-4 text-sm"
        >
          Preview de interface. As capturas privadas são exibidas somente no
          Jardim autenticado em produção.
        </div>
      )}
      {(overview.error || archive.error) && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/5 p-4 text-sm text-destructive"
        >
          <WifiOff className="mt-0.5 size-4 shrink-0" />{" "}
          {overview.error?.message || archive.error?.message}
        </div>
      )}
      <ActivityMetrics overview={overview.data} />
      <ActivityTrend rows={overview.data?.last7Days} />
      <ActivityArchive
        items={items}
        products={overview.data?.products ?? []}
        archive={archive}
      />
      {!isPreview && <CulturalHistory />}
      <RecentCaptures logs={overview.data?.logs ?? []} />
      <footer className="flex items-start gap-2 rounded-xl border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        <p>
          Este arquivo é privado e não é publicado automaticamente na timeline.
          Os logs registram recebimentos e duplicações sem guardar tokens de
          dispositivo. Capturas antigas não são excluídas.
        </p>
      </footer>
    </div>
  );
}
