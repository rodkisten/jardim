import { useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import type { Snapshot } from "@rodkisten/jardim-contracts";
import { db } from "../utils/db";
export function HistoryPreview({
  history,
}: {
  history: ReturnType<typeof Snapshot.parse>[];
}) {
  const [query, setQuery] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  if (!history.length) return null;
  const filtered = history.filter((s) =>
    s.memory.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  return (
    <details className="space-y-2 rounded-lg border border-border p-3">
      <summary>Snapshots arquivados · {history.length}</summary>
      <input
        className="w-full rounded border border-border bg-background p-2 text-sm"
        placeholder="Buscar revisão"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {filtered.slice(0, 30).map((s) => (
        <div
          key={s.memory.id + ":" + s.revision}
          className="space-y-2 border-b border-border py-2"
        >
          <p className="font-medium">
            {s.memory.title} · r{s.revision}
          </p>
          <p className="max-h-32 overflow-auto whitespace-pre-wrap text-xs">
            {s.memory.body}
          </p>
          <Button
            variant="outline"
            disabled={busy}
            onClick={async () => {
              if (
                !confirm(
                  "Criar uma nova memória a partir deste snapshot, sem alterar a original?",
                )
              )
                return;
              setBusy(true);
              try {
                await db.plant({
                  title: s.memory.title,
                  body: s.memory.body.replace(/\[anexo:[a-f0-9-]{36}\]/gi, ""),
                  tags: s.memory.tags,
                });
                setMessage("Cópia textual criada.");
              } catch {
                setMessage("Não foi possível criar a cópia.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Recuperar cópia textual
          </Button>
        </div>
      ))}
      {message && <p role="status">{message}</p>}
    </details>
  );
}
