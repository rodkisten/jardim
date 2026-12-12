import { Button, Card, CardContent, Input } from "@rodkisten/girassol/react";
import type { useVault } from "../hooks/useVault";
import { Download } from "lucide-react";
import { db } from "../../../utils/db";
import { inventory } from "../../../utils/vault-inventory";
import { exportMedia } from "../../../utils/vault-media";
export function VaultBackup({ state }: { state: ReturnType<typeof useVault> }) {
  const {
    busy,
    run,
    audit,
    setAudit,
    password,
    setPassword,
    confirmation,
    setConfirmation,
    setPreview,
    setProgress,
    setMessage,
  } = state;
  return (
    <Card>
      <CardContent className="space-y-3">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              setAudit(
                await db.transaction(
                  "r",
                  db.memories,
                  db.attachments,
                  db.capsules,
                  db.versions,
                  async () =>
                    inventory(
                      [
                        ...(await db.memories.toArray()),
                        ...(await db.capsules.toArray()).flatMap(
                          (c) => c.payload.memories,
                        ),
                        ...(await db.versions.toArray()).map((v) => v.memory),
                      ],
                      await db.attachments.toArray(),
                    ),
                ),
              );
            })
          }
        >
          Verificar cobertura local
        </Button>
        {audit && (
          <p className="text-sm">
            {audit.memories} memórias · {audit.attachments} anexos ·{" "}
            {audit.missing.length} mídias ausentes ·{" "}
            {Math.round(audit.bytes / 1024)} KiB
          </p>
        )}
        <label className="block text-sm">
          Senha do backup
          <Input
            type="password"
            autoComplete="new-password"
            value={password}
            disabled={busy}
            onChange={(e) => {
              setPassword(e.target.value);
              setPreview(undefined);
            }}
          />
        </label>
        <label className="block text-sm">
          Confirme para exportar
          <Input
            type="password"
            autoComplete="new-password"
            value={confirmation}
            disabled={busy}
            onChange={(e) => setConfirmation(e.target.value)}
          />
        </label>
        <Button
          disabled={busy || password.length < 12 || password !== confirmation}
          onClick={() =>
            void run(async () => {
              const blob = await exportMedia(db, password, setProgress);
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download =
                "jardim-" + new Date().toISOString().slice(0, 10) + ".jardim";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 30000);
              setMessage(
                "Backup preparado: " + Math.round(blob.size / 1024) + " KiB.",
              );
              setPassword("");
              setConfirmation("");
            })
          }
        >
          <Download className="size-4" /> Exportar criptografado
        </Button>
      </CardContent>
    </Card>
  );
}
