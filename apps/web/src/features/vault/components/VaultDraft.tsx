import { Button, Card, CardContent } from "@rodkisten/girassol/react";
import type { useVault } from "../hooks/useVault";
import {
  exportDraft,
  importDraft,
  restoreDraft,
} from "../../../utils/vault-draft";
import { loadComposer } from "../../../utils/composer-store";
export function VaultDraft({ state }: { state: ReturnType<typeof useVault> }) {
  const {
    busy,
    run,
    password,
    confirmation,
    draftFile,
    setDraftFile,
    draftPreview,
    setDraftPreview,
    setMessage,
  } = state;
  return (
    <Card>
      <CardContent className="space-y-3">
        <h2 className="font-semibold">Rascunhos protegidos</h2>
        <p className="text-sm text-muted-foreground">
          Exporta o último rascunho salvo, incluindo notas e anexos. Usa a senha
          acima.
        </p>
        <Button
          disabled={busy || password.length < 12 || password !== confirmation}
          onClick={() =>
            void run(async () => {
              const blob = await exportDraft(await loadComposer(), password);
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "rascunho.jardimdraft";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 30000);
              setMessage("Rascunho criptografado preparado.");
            })
          }
        >
          Exportar rascunho
        </Button>
        <input
          type="file"
          accept=".jardimdraft"
          disabled={busy}
          onChange={(e) => {
            setDraftFile(e.target.files?.[0]);
            setDraftPreview(undefined);
          }}
        />
        <Button
          variant="outline"
          disabled={busy || !draftFile || password.length < 12}
          onClick={() =>
            void run(async () => {
              if (draftFile)
                setDraftPreview(await importDraft(draftFile, password));
            })
          }
        >
          Verificar rascunho
        </Button>
        {draftPreview && (
          <div className="space-y-2">
            <p>
              {draftPreview.notes?.length ?? 0} notas ·{" "}
              {draftPreview.attachments.length} anexos
            </p>
            <Button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await restoreDraft(draftPreview);
                  setDraftPreview(undefined);
                  setDraftFile(undefined);
                  setMessage("Rascunho restaurado. Abra o diário.");
                })
              }
            >
              Restaurar se editor vazio
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
