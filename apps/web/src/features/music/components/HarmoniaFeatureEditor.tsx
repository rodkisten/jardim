import { useState } from "react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import {
  acousticDimensions,
  acousticLabels,
  manualFeature,
  type AcousticDimension,
} from "../../../utils/harmonia-features";
import { ingestAcousticFeatures } from "../../../utils/harmonia-store";

export function HarmoniaFeatureEditor({ trackId }: { trackId: string }) {
  const [dimension, setDimension] = useState<AcousticDimension>("bpm");
  const [value, setValue] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!value.trim()) return;
    setBusy(true);
    try {
      const feature = manualFeature(trackId, dimension, Number(value));
      const result = await ingestAcousticFeatures({
        format: "jardim-harmonia",
        version: 1,
        features: [feature],
      });
      setStatus(
        result.stored
          ? "Atributo salvo neste dispositivo."
          : "Atributo não alterado.",
      );
      if (result.stored) setValue("");
    } catch {
      setStatus("Valor inválido ou falha ao salvar. Confira o intervalo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <label className="block text-xs text-muted-foreground">
        Registrar atributo manualmente
        <select
          value={dimension}
          onChange={(event) => {
            setDimension(event.target.value as AcousticDimension);
            setValue("");
            setStatus("");
          }}
          className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
        >
          {acousticDimensions.map((key) => (
            <option key={key} value={key}>
              {acousticLabels[key]}
            </option>
          ))}
        </select>
      </label>
      <div className="flex gap-2">
        <Input
          aria-label="Valor do atributo"
          type="number"
          step="any"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={
            dimension === "bpm"
              ? "1–500"
              : dimension === "key"
                ? "0–11"
                : dimension === "loudness"
                  ? "-100 a 10"
                  : "0–1"
          }
          required
        />
        <Button type="submit" disabled={busy || !value.trim()}>
          Salvar
        </Button>
      </div>
      {status && (
        <p role="status" className="text-xs text-muted-foreground">
          {status}
        </p>
      )}
    </form>
  );
}
