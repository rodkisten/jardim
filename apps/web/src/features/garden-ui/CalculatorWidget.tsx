import { useState } from "react";
import type { GardenBlock } from "./schema";

const operations = {
  add: { symbol: "+", run: (a: number, b: number) => a + b },
  subtract: { symbol: "−", run: (a: number, b: number) => a - b },
  multiply: { symbol: "×", run: (a: number, b: number) => a * b },
  divide: { symbol: "÷", run: (a: number, b: number) => a / b },
};

export function CalculatorWidget({
  block,
}: {
  block: Extract<GardenBlock, { type: "calculator" }>;
}) {
  const [left, setLeft] = useState(String(block.left));
  const [right, setRight] = useState(String(block.right));
  const [operation, setOperation] = useState(block.operation);
  const result =
    left.trim() && right.trim()
      ? operations[operation].run(Number(left), Number(right))
      : NaN;
  const valid = Number.isFinite(result);
  const inputClass =
    "min-w-0 w-full rounded-md border border-border bg-background p-2 text-sm tabular-nums";
  return (
    <section className="space-y-3 rounded-xl border border-border p-3">
      <h3 className="text-sm font-medium">{block.title}</h3>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2">
        <input
          aria-label="Primeiro valor"
          type="number"
          step="any"
          className={inputClass}
          value={left}
          onChange={(event) => setLeft(event.target.value)}
        />
        <select
          aria-label="Operação"
          className="rounded-md border border-border bg-background p-2"
          value={operation}
          onChange={(event) =>
            setOperation(event.target.value as typeof operation)
          }
        >
          {Object.entries(operations).map(([key, item]) => (
            <option key={key} value={key}>
              {item.symbol}
            </option>
          ))}
        </select>
        <input
          aria-label="Segundo valor"
          type="number"
          step="any"
          className={inputClass}
          value={right}
          onChange={(event) => setRight(event.target.value)}
        />
      </div>
      <output
        className="block break-all text-2xl font-semibold tabular-nums"
        aria-live="polite"
      >
        {valid
          ? result.toLocaleString("pt-BR", { maximumSignificantDigits: 12 }) +
            (block.unit ?? "")
          : "Resultado indefinido"}
      </output>
    </section>
  );
}
