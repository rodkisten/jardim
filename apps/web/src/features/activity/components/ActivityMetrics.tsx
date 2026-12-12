import { DisplayDate } from "../../../components/DisplayDate";
import { formatDisplayDate } from "../../../utils/display-date";
import { Activity, Clock3, Copy, Database } from "lucide-react";
import { ActivityMetric } from "./ActivityMetric";
import { formatNumber } from "../lib/formatting";
import type { Overview } from "../lib/types";

export function ActivityMetrics({ overview }: { overview?: Overview }) {
  return (
    <section className="grid grid-cols-2 gap-3" aria-label="Resumo da captura">
      <ActivityMetric
        icon={Database}
        label="Atividades arquivadas"
        value={formatNumber(overview?.total ?? 0)}
        note="Registros únicos armazenados"
      />
      <ActivityMetric
        icon={Activity}
        label="Últimas 24 horas"
        value={formatNumber(overview?.last24Hours ?? 0)}
        note="Novos eventos recebidos"
      />
      <ActivityMetric
        icon={Copy}
        label="Duplicações detectadas"
        value={formatNumber(overview?.duplicatesLogged ?? 0)}
        note="Nas capturas com logs"
      />
      <ActivityMetric
        icon={Clock3}
        label="Última sincronização"
        value={
          overview?.lastSync
            ? formatDisplayDate(overview.lastSync, { mode: "time" })
            : "—"
        }
        note={
          overview?.lastSync ? (
            <DisplayDate value={overview.lastSync} />
          ) : (
            "Nenhuma captura confirmada"
          )
        }
      />
    </section>
  );
}
