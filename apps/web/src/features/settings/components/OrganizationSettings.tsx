import { CacheDashboard } from './CacheDashboard';
import { CulturalSyncStatus } from '../../cultural-import/CulturalSyncStatus';
import { confirmImport } from '../../cultural-import/library';
import { useState } from 'react';
import { CulturalImportPanel } from '../../cultural-import/CulturalImportPanel';
import { LayoutEditToggle } from '../../../components/LayoutEditToggle';
import { ModuleSettings } from './ModuleSettings';
import { Card, CardContent } from '@rodkisten/girassol/react';
import { Link } from '@tanstack/react-router';
export function OrganizationSettings() {
  const [prepared, setPrepared] = useState<string>();
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-3">
          <h2 className="font-semibold">Layout Studio</h2>
          <p className="text-sm text-muted-foreground">
            Ative a edição compartilhada entre Home e Insights. A ordem é salva ao soltar.
          </p>
          <LayoutEditToggle />
          <div className="flex flex-wrap gap-3 text-sm">
            <Link to="/" className="text-primary">
              Home
            </Link>
            <Link to="/insights" className="text-primary">
              Insights
            </Link>
          </div>
        </CardContent>
      </Card>
      <ModuleSettings />
      <CacheDashboard />
      <CulturalSyncStatus />
      <CulturalImportPanel
        onReady={(id) => {
          setPrepared('Salvando histórico…');
          void confirmImport(id)
            .then((count) =>
              setPrepared(
                count.toLocaleString('pt-BR') + ' novos registros salvos neste dispositivo.',
              ),
            )
            .catch(() => setPrepared('Falha ao salvar. Tente novamente.'));
        }}
      />
      {prepared && (
        <p role="status" className="text-sm text-muted-foreground">
          {prepared}
        </p>
      )}
    </div>
  );
}
