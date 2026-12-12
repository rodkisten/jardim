import { DisplayDate } from "../../../components/DisplayDate";
import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import { useOracle } from "../../../hooks/useOracle";
import { useModules } from "../../../hooks/useModules";
import { OracleResponse } from "../../../components/OracleResponse";
import { astroContext } from "../../../utils/astro-context";
import {
  celestialDB,
  type CelestialReading,
} from "../../../utils/celestial-db";
import type { HouseSystem } from "../../../utils/astro-houses";
export type AtlasTarget = {
  kind:
    | "planet"
    | "sign"
    | "house"
    | "aspect"
    | "element"
    | "modality"
    | "axis"
    | "overview";
  label: string;
};
export function AtlasInterpretation({
  target,
  instant,
  latitude,
  longitude,
  system,
  natal = true,
}: {
  target: AtlasTarget;
  instant: string;
  latitude?: number | null;
  longitude?: number | null;
  system: HouseSystem;
  natal?: boolean;
}) {
  const preferences = useModules();
  const result = useOracle<AtlasTarget>("astro", (focus) => ({
    model: preferences.oracleModel,
    ...astroContext(
      natal ? new Date().toISOString() : new Date(instant).toISOString(),
      natal ? instant : undefined,
      latitude,
      longitude,
      system,
    ),
    focus,
  }));
  const chart = JSON.stringify([
    instant,
    latitude ?? null,
    longitude ?? null,
    system,
    natal ? "natal" : "sky",
  ]);
  const [saved, setSaved] = useState<CelestialReading[]>([]);
  const [storageError, setStorageError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const subscription = liveQuery(() =>
      celestialDB.readings
        .where("[chart+kind+label]")
        .equals([chart, target.kind, target.label])
        .toArray(),
    ).subscribe({
      next: (rows) => setSaved(rows.sort((a, b) => b.createdAt - a.createdAt)),
      error: () =>
        setStorageError("Não foi possível abrir a biblioteca local."),
    });
    return () => subscription.unsubscribe();
  }, [chart, target.kind, target.label]);
  async function save() {
    if (!result.complete || !result.data || saving) return;
    setSaving(true);
    setStorageError("");
    try {
      const row = {
        id: crypto.randomUUID(),
        chart,
        kind: target.kind,
        label: target.label,
        ...result.data,
        createdAt: Date.now(),
      };
      await celestialDB.readings.add(row);
    } catch {
      setStorageError("Não foi possível salvar a interpretação.");
    } finally {
      setSaving(false);
    }
  }
  const enabled = preferences.oracle && preferences.oracleAstro;
  return (
    <section className="oracle-atlas">
      <h3 className="jardim-editorial text-xl">{target.label}</h3>
      <p className="text-sm text-muted-foreground">
        {natal
          ? "Interpretação simbólica do mapa natal."
          : "Interpretação simbólica do céu selecionado, sem mapa natal."}
      </p>
      {enabled ? (
        <div className="oracle-consent">
          <p className="text-xs text-muted-foreground">
            A geração envia à IA da Cloudflare os dados astrológicos calculados
            e suas instruções, sem nome ou coordenadas de nascimento.
          </p>
          <button
            type="button"
            className="min-h-11 w-full rounded-xl bg-primary px-3 text-primary-foreground disabled:opacity-50"
            disabled={result.isPending}
            onClick={() => result.mutate(target)}
          >
            Interpretar com o Oráculo
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Ative o Oráculo Astro nas configurações para gerar novas
          interpretações.
        </p>
      )}
      {result.isPending && (
        <button type="button" className="min-h-11" onClick={result.cancel}>
          Parar geração
        </button>
      )}
      <OracleResponse
        complete={result.complete}
        pending={result.isPending}
        data={result.data}
        error={result.isError}
        errorMessage={result.errorMessage}
        onClear={result.reset}
      />
      {result.complete && result.data && (
        <button
          type="button"
          disabled={
            saving ||
            saved.some(
              (row) =>
                row.text === result.data?.text &&
                row.model === result.data?.model,
            )
          }
          onClick={() => void save()}
          className="min-h-11 rounded-xl border border-border px-3"
        >
          Guardar na Biblioteca Celestial
        </button>
      )}
      {storageError && (
        <p role="alert" className="text-sm">
          {storageError}
        </p>
      )}
      {saved.length > 0 && (
        <section className="space-y-2">
          <h4 className="font-semibold">
            Biblioteca Celestial · {saved.length}
          </h4>
          {saved.map((row) => (
            <details
              key={row.id}
              className="rounded-xl border border-border p-3"
            >
              <summary className="cursor-pointer text-sm">
                {<DisplayDate value={row.createdAt} />}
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
                  if (window.confirm("Excluir esta interpretação local?"))
                    void celestialDB.readings
                      .delete(row.id)
                      .then(() =>
                        setSaved((old) =>
                          old.filter((item) => item.id !== row.id),
                        ),
                      )
                      .catch(() =>
                        setStorageError("Não foi possível excluir."),
                      );
                }}
              >
                Excluir interpretação
              </button>
            </details>
          ))}
        </section>
      )}
    </section>
  );
}
