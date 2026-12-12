import { DisplayDate } from "../../../components/DisplayDate";
import { useEffect, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  celestialDB,
  type CelestialReading,
} from "../../../utils/celestial-db";
import { OracleResponse } from "../../../components/OracleResponse";
import { liveQuery } from "dexie";
export function CelestialLibrary() {
  const { libraryQ = "" } = useSearch({ from: "/astro" });
  const navigate = useNavigate({ from: "/astro" });
  const [rows, setRows] = useState<CelestialReading[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const sub = liveQuery(() =>
      celestialDB.readings.orderBy("createdAt").reverse().toArray(),
    ).subscribe({
      next: (items) => {
        setRows(items);
        setLoading(false);
      },
      error: () => {
        setError("Não foi possível abrir a biblioteca.");
        setLoading(false);
      },
    });
    return () => sub.unsubscribe();
  }, []);
  const q = libraryQ.toLocaleLowerCase("pt-BR");
  const visible = rows.filter((row) =>
    [row.label, row.kind, row.text].some((value) =>
      value.toLocaleLowerCase("pt-BR").includes(q),
    ),
  );
  return (
    <section className="space-y-3">
      <h2 className="jardim-editorial text-2xl">Biblioteca Celestial</h2>
      <p className="text-sm text-muted-foreground">
        Interpretações guardadas neste dispositivo.
      </p>
      <input
        placeholder="Pesquisar interpretações"
        aria-label="Pesquisar interpretações"
        className="w-full rounded-xl border border-border bg-card p-3 text-base"
        value={libraryQ}
        onChange={(e) =>
          void navigate({
            search: (old) => ({
              ...old,
              libraryQ: e.target.value || undefined,
            }),
            replace: true,
          })
        }
      />
      {error && <p role="alert">{error}</p>}
      {loading ? (
        <p>Carregando…</p>
      ) : (
        <p className="text-sm">{visible.length} interpretações</p>
      )}
      {visible.map((row) => (
        <details key={row.id} className="oracle-archive-entry">
          <summary className="cursor-pointer font-semibold">
            {row.label}
            <span className="block text-xs text-muted-foreground">
              {<DisplayDate value={row.createdAt} />}
            </span>
          </summary>
          <OracleResponse
            archived
            pending={false}
            data={{ text: row.text, model: row.model }}
            error={false}
            errorMessage=""
            onClear={() => {}}
          />
          <button
            type="button"
            className="min-h-11 text-sm"
            onClick={() => {
              if (confirm("Excluir esta interpretação?"))
                void celestialDB.readings
                  .delete(row.id)
                  .catch(() => setError("Não foi possível excluir."));
            }}
          >
            Excluir
          </button>
        </details>
      ))}
    </section>
  );
}
