import { CulturalDataSettings } from "./CulturalDataSettings";
import { OraclePromptSettings } from "../../../components/OraclePromptSettings";
import { CulturalEnrichmentPanel } from "../../../components/CulturalEnrichmentPanel";
import {
  useInsightSettings,
  updateInsights,
} from "../../../hooks/useInsightSettings";
import { InsightSettingsPanel } from "./InsightSettingsPanel";
import { Card, CardContent } from "@rodkisten/girassol/react";
export function IntelligenceSettings() {
  const settings = useInsightSettings();
  return (
    <div className="space-y-4">
      <OraclePromptSettings />
      <InsightSettingsPanel />
      <CulturalEnrichmentPanel />
      <CulturalDataSettings />
      <Card>
        <CardContent className="space-y-3">
          <h2 className="font-semibold">Sentio · Sentimentos</h2>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={settings.sentioAutomatic}
              onChange={(event) =>
                updateInsights({
                  ...settings,
                  sentioAutomatic: event.target.checked,
                })
              }
            />
            Analisar automaticamente neste dispositivo
          </label>
          <p className="text-xs text-muted-foreground">
            Análise lexical local, sem envio de notas. Sugestões não são
            sentimentos confirmados.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
