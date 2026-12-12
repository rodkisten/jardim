import { DisplayDate } from "../../../components/DisplayDate";
import { Button, Card, CardContent } from "@rodkisten/girassol/react";
import type { useVault } from "../hooks/useVault";
import { Upload } from "lucide-react";
import { db } from "../../../utils/db";
import { inventory } from "../../../utils/vault-inventory";
import { importMedia, restoreMedia } from "../../../utils/vault-media";
import { HistoryPreview } from "../../../components/HistoryPreview";
export function VaultRestore({
  state,
}: {
  state: ReturnType<typeof useVault>;
}) {
  const {
    busy,
    run,
    file,
    setFile,
    password,
    setPassword,
    setConfirmation,
    preview,
    setPreview,
    setProgress,
    setMessage,
  } = state;
  return (
    <Card>
      <CardContent className="space-y-3">
        <h2 className="font-semibold">Restaurar</h2>
        <input
          type="file"
          accept=".jardim"
          disabled={busy}
          onChange={(e) => {
            setFile(e.target.files?.[0]);
            setPreview(undefined);
          }}
        />
        <Button
          variant="outline"
          disabled={busy || !file || password.length < 12}
          onClick={() =>
            void run(async () => {
              if (file)
                setPreview(await importMedia(file, password, setProgress));
            })
          }
        >
          <Upload className="size-4" /> Verificar arquivo
        </Button>
        {preview && (
          <div className="space-y-2">
            <HistoryPreview history={preview.history ?? []} />
            <p>
              {preview.backup.memories.length} memórias ·{" "}
              {preview.attachments.length} anexos ·{" "}
              {preview.capsules?.length ?? 0} cápsulas ·{" "}
              {<DisplayDate value={preview.backup.exportedAt} />}
            </p>
            {inventory(
              [
                ...preview.backup.memories,
                ...(preview.capsules ?? []).flatMap((c) => c.payload.memories),
              ],
              preview.attachments,
            ).missing.length > 0 && (
              <p role="alert" className="text-sm text-muted-foreground">
                Atenção:{" "}
                {
                  inventory(preview.backup.memories, preview.attachments)
                    .missing.length
                }{" "}
                mídias referenciadas não estão no arquivo.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Memórias existentes não serão sobrescritas. Novas memórias entram
              na fila de sincronização.
            </p>
            <Button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const result = await restoreMedia(db, preview);
                  setMessage(
                    result.added +
                      " restauradas, " +
                      result.skipped +
                      " ignoradas, " +
                      result.mediaAdded +
                      " anexos restaurados, " +
                      result.capsulesAdded +
                      " cápsulas.",
                  );
                  setPreview(undefined);
                  setPassword("");
                  setConfirmation("");
                  setFile(undefined);
                })
              }
            >
              Confirmar restauração
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
