import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { db } from "../../../utils/db";
import { composer } from "../../../utils/composer-store";
import { syncDB } from "../../../utils/cloud-sync";
import { inventory } from "../../../utils/vault-inventory";

export function IntegrityCenter() {
  const counts = useLiveQuery(
    () =>
      db.transaction(
        "r",
        db.memories,
        db.attachments,
        db.outbox,
        db.mutations,
        db.conflicts,
        async () => ({
          memories: await db.memories.count(),
          attachments: await db.attachments.count(),
          pending: (await db.outbox.count()) + (await db.mutations.count()),
          conflicts: await db.conflicts.count(),
        }),
      ),
    [],
  );
  const draft = useLiveQuery(() => composer.drafts.count(), []);
  const cloud = useLiveQuery(() => syncDB.outbox.count(), []);
  const [audit, setAudit] = useState<ReturnType<typeof inventory>>();
  const [storage, setStorage] = useState<StorageEstimate>();
  const [persistent, setPersistent] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function inspect() {
    setBusy(true);
    setError("");
    try {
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
      setStorage(await navigator.storage?.estimate?.());
      setPersistent(await navigator.storage?.persisted?.());
    } catch {
      setError("Não foi possível concluir a auditoria local.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="jardim-editorial text-lg">Central de integridade</h2>
      <p className="text-sm text-muted-foreground">
        Diagnóstico local, sem enviar ou excluir dados.
      </p>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {Object.entries({
          Memórias: counts?.memories,
          Anexos: counts?.attachments,
          "Operações locais": counts?.pending,
          Conflitos: counts?.conflicts,
          Rascunhos: draft,
          "Fila de nuvem": cloud,
        }).map(([label, value]) => (
          <div key={label} className="rounded-lg bg-muted/40 p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-xl tabular-nums">{value ?? "…"}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        disabled={busy}
        onClick={() => void inspect()}
        className="min-h-11 w-full rounded-lg border border-border px-3 text-sm"
      >
        {busy ? "Verificando…" : "Auditar armazenamento"}
      </button>
      {audit && (
        <div role="status" className="space-y-1 text-sm">
          <p>
            {audit.missing.length} referências sem mídia local (podem existir na
            nuvem).
          </p>
          <p>
            {audit.unreferenced} anexos sem referência nas memórias, cápsulas e
            revisões examinadas.
          </p>
          <p>{Math.round(audit.bytes / 1048576)} MiB de anexos locais.</p>
          {storage?.usage !== undefined && (
            <p>
              {Math.round(storage.usage / 1048576)} MiB utilizados na origem.
            </p>
          )}
          {persistent !== undefined && (
            <p>
              Armazenamento persistente:{" "}
              {persistent ? "concedido" : "não concedido"}.
            </p>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3 text-sm">
        <Link to="/vault" className="text-primary underline">
          Cofre e backup
        </Link>
        <Link to="/conflicts" className="text-primary underline">
          Revisar conflitos
        </Link>
      </div>
    </section>
  );
}
