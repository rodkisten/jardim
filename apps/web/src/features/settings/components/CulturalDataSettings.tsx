import { CulturalSyncStatus } from "../../cultural-import/CulturalSyncStatus";
import { confirmImport } from "../../cultural-import/library";
import { useState } from "react";
import { CulturalImportPanel } from "../../cultural-import/CulturalImportPanel";

export function CulturalDataSettings() {
  const [prepared, setPrepared] = useState<string>();
  return (
    <section className="space-y-3" aria-label="Histórico cultural">
      <h2 className="font-semibold">Histórico cultural</h2>
      <CulturalSyncStatus />
      <CulturalImportPanel
        onReady={(id) => {
          setPrepared("Salvando histórico…");
          void confirmImport(id)
            .then((count) =>
              setPrepared(
                count.toLocaleString("pt-BR") +
                  " novos registros salvos neste dispositivo.",
              ),
            )
            .catch(() => setPrepared("Falha ao salvar. Tente novamente."));
        }}
      />
      {prepared && (
        <p role="status" className="text-sm text-muted-foreground">
          {prepared}
        </p>
      )}
    </section>
  );
}
