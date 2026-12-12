import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import { syncDB } from "../utils/cloud-sync";
import { resolveCloudConflict } from "../utils/cloud-sync-conflicts";
export function CloudConflictReview({ disabled }: { disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const rows = useLiveQuery(
    async () =>
      Promise.all(
        (
          await syncDB.outbox
            .where("state")
            .anyOf("conflict", "paused")
            .toArray()
        ).map(async (item) => ({
          item:
            item.collection === "garden_interactions"
              ? {
                  ...item,
                  payload: {
                    values: (await syncDB.garden.get(item.id))?.values ?? {},
                  },
                }
              : item,
          remote: await syncDB.remote.get([item.collection, item.id]),
        })),
      ),
    [],
  );
  const archived = useLiveQuery(() => syncDB.archive.count(), []);
  async function resolve(
    key: string,
    revision: string,
    choice: "local" | "remote",
  ) {
    setBusy(true);
    try {
      await resolveCloudConflict(key, revision, choice);
      setMessage(
        "Decisão salva. A alteração original permanece no arquivo local.",
      );
    } catch {
      setMessage(
        "Não foi possível resolver. Atualize a sincronização e tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 border-t border-border pt-3">
      <h3 className="font-medium">Conflitos da nuvem</h3>
      <p className="text-xs text-muted-foreground">
        Para cards, usar a nuvem arquiva a versão local e aplica a remota. Nos
        demais registros, pausar mantém a versão local e bloqueia novos envios
        deste registro até revisão. Preparar local permite nova tentativa,
        inclusive pelo ciclo automático autorizado. Cópias arquivadas:{" "}
        {archived ?? "…"}.
      </p>
      {rows?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nenhum conflito pendente.
        </p>
      )}
      {rows?.map(({ item, remote }) => (
        <details key={item.key} className="rounded-lg border border-border p-3">
          <summary className="cursor-pointer break-all text-sm font-medium">
            {item.collection} · {item.id} ·{" "}
            {item.state === "paused" ? "Pausado" : "Conflito"}
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              { label: "Local", value: item },
              { label: "Nuvem", value: remote },
            ].map(({ label, value }) => (
              <div key={label} className="min-w-0">
                <p className="text-xs font-medium">{label}</p>
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded bg-muted p-2 text-xs">
                  {value
                    ? JSON.stringify(
                        value.deleted ? { deleted: true } : value.payload,
                        null,
                        2,
                      )
                    : "Ainda não recebido"}
                </pre>
              </div>
            ))}
          </div>
          <p className="my-2 text-xs text-muted-foreground">
            Revisão esperada: {item.expectedRevision} · Remota:{" "}
            {remote?.revision ?? "—"}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={disabled || busy || !remote}
              onClick={() =>
                remote && void resolve(item.key, remote.revision, "local")
              }
            >
              Preparar versão local
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={disabled || busy || !remote}
              onClick={() =>
                remote && void resolve(item.key, remote.revision, "remote")
              }
            >
              {item.collection === "garden_interactions"
                ? "Usar versão da nuvem"
                : "Pausar envio local"}
            </Button>
          </div>
        </details>
      ))}
      <p role="status" className="text-xs text-muted-foreground">
        {message}
      </p>
    </section>
  );
}
