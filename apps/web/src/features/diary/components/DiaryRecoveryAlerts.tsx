import { Button } from '@rodkisten/girassol/react';

type DiaryRecoveryAlertsProps = {
  storageError: string;
  conflict: boolean;
  exporting: boolean;
  processing: boolean;
  error: string;
  exportRecovery: () => Promise<void>;
  retry: () => void;
};

export function DiaryRecoveryAlerts({
  storageError, conflict, exporting, processing, error, exportRecovery, retry,
}: DiaryRecoveryAlertsProps) {
  return (
    <>
        {storageError && (
          <p role="alert" className="break-words text-sm text-destructive">
            Falha no rascunho: {storageError}
          </p>
        )}
        {conflict && (
          <section className="space-y-2 rounded-xl border border-border bg-card p-3" role="alert">
            <h2 className="font-medium">Rascunho alterado em outra aba</h2>
            <p className="text-sm text-muted-foreground">
              Suas alterações estão nesta aba. Exporte uma cópia com os anexos antes de recarregar. A
              importação automática desse arquivo ainda não está disponível.
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={exporting || processing}
              onClick={() => void exportRecovery()}
            >
              {exporting ? 'Preparando cópia…' : 'Exportar rascunho e anexos'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={exporting || processing}
              onClick={() => {
                if (
                  window.confirm(
                    'Confirme que guardou sua cópia. Recarregar descarta as alterações desta aba.',
                  )
                )
                  window.location.reload();
              }}
            >
              Carregar versão mais recente
            </Button>
          </section>
        )}
        {storageError && !conflict && (
          <Button type="button" variant="outline" onClick={retry}>
            Tentar salvar rascunho novamente
          </Button>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
    </>
  );
}
