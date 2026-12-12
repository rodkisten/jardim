import { useState } from "react";
import { Button } from "../../../components/ui/button";
import type { AcousticFeature } from "../../../utils/harmonia-features";
import { ingestAcousticFeatures } from "../../../utils/harmonia-store";

export function HarmoniaImport({
  features,
}: {
  features: readonly AcousticFeature[];
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function load(file: File) {
    setBusy(true);
    try {
      if (file.size > 4 * 1024 * 1024) throw Error("size");
      const result = await ingestAcousticFeatures(
        JSON.parse(await file.text()),
      );
      setStatus(
        `${result.stored} atributos atualizados · ${result.unchanged} preservados · ${result.unknown} sem faixa correspondente · ${result.conflicts} conflitos preservados.`,
      );
    } catch {
      setStatus(
        "Arquivo inválido, acima de 4 MB ou falha na importação. Nenhum lote inválido é gravado.",
      );
    } finally {
      setBusy(false);
    }
  }
  function download(value: unknown, filename: string) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <details className="space-y-2 rounded-lg border border-border p-3">
      <summary className="font-medium text-sm">
        Importar e exportar atributos
      </summary>
      <p className="text-xs text-muted-foreground">
        Somente arquivos autorizados, com identificador exato da faixa, origem e
        data. Não baixa áudio, não faz consultas externas e não envia o
        histórico.
      </p>
      <label className="block text-xs">
        Importar JSON Harmonia (até 5.000 observações)
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          className="block w-full text-xs"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void load(file);
          }}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          type="button"
          onClick={() =>
            download(
              {
                format: "jardim-harmonia",
                version: 1,
                features: [
                  {
                    trackId: "SUBSTITUA_PELO_ID_DA_FAIXA",
                    dimension: "bpm",
                    value: 120,
                    provider: "sua-fonte",
                    model: "versao-do-modelo",
                    method: "analysis",
                    observedAt: new Date().toISOString(),
                  },
                ],
              },
              "harmonia-modelo.json",
            )
          }
        >
          Modelo JSON
        </Button>
        {Array.from(
          { length: Math.ceil(features.length / 5000) },
          (_, index) => (
            <Button
              key={index}
              size="sm"
              variant="outline"
              type="button"
              onClick={() =>
                download(
                  {
                    format: "jardim-harmonia",
                    version: 1,
                    features: features.slice(index * 5000, (index + 1) * 5000),
                  },
                  "harmonia-atributos-" + (index + 1) + ".json",
                )
              }
            >
              Exportar atributos
              {features.length > 5000 ? " · parte " + (index + 1) : ""}
            </Button>
          ),
        )}
      </div>
      {status && (
        <p role="status" className="text-xs">
          {status}
        </p>
      )}
    </details>
  );
}
