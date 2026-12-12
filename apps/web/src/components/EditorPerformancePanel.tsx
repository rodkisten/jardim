import { useState, useSyncExternalStore } from "react";
import { Button } from "@rodkisten/girassol/react";
import {
  clearPerformanceSamples,
  getPerformanceSamples,
  subscribePerformance,
} from "../utils/editor-performance";

function Metrics() {
  const samples = useSyncExternalStore(
    subscribePerformance,
    getPerformanceSamples,
    getPerformanceSamples,
  );
  const names = [...new Set(samples.map((sample) => sample.name))];
  return (
    <div className="space-y-2">
      {names.length === 0 && (
        <p className="text-muted-foreground">
          Edite uma nota para coletar métricas.
        </p>
      )}
      {names.map((name) => {
        const values = samples
          .filter((sample) => sample.name === name)
          .map((sample) => sample.duration)
          .sort((a, b) => a - b);
        const average =
          values.reduce((sum, value) => sum + value, 0) / values.length;
        const p95 = values[Math.ceil(values.length * 0.95) - 1];
        return (
          <div key={name} className="rounded-md border border-border p-2">
            <p className="font-medium">{name}</p>
            <p className="text-muted-foreground">
              {values.length} amostras · média {average.toFixed(1)} ms · p95{" "}
              {p95.toFixed(1)} ms
            </p>
          </div>
        );
      })}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={clearPerformanceSamples}
      >
        Limpar métricas
      </Button>
    </div>
  );
}

export function EditorPerformancePanel() {
  const [open, setOpen] = useState(false);
  return (
    <section className="space-y-2 rounded-lg border border-border p-2 text-xs">
      <button
        type="button"
        className="w-full text-left font-medium"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Performance do editor {open ? "▾" : "▸"}
      </button>
      {open && <Metrics />}
    </section>
  );
}
