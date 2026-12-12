import { useState } from "react";
import { GardenWidget } from "../garden-ui/GardenWidget";
import { GardenProperties } from "../garden-ui/GardenProperties";
import { gardenTemplates } from "../garden-ui/catalog";
import { parseGardenBlock } from "../garden-ui/schema";
import { Button } from "../../components/ui/button";

export function LabPreview({ index }: { index: number }) {
  const template = gardenTemplates[index];
  const [initial] = useState(() =>
    JSON.stringify(
      { version: 1, id: crypto.randomUUID(), ...template.block },
      null,
      2,
    ),
  );
  const [source, setSource] = useState(initial);
  const [compact, setCompact] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [revision, setRevision] = useState(0);
  return (
    <section className="min-w-0 space-y-4 rounded-xl border border-border p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{template.label}</h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-pressed={compact}
            onClick={() => setCompact(!compact)}
          >
            {compact ? "Expandir" : "Mobile"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSource(initial);
              setRevision((value) => value + 1);
            }}
          >
            Reset
          </Button>
        </div>
      </header>
      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_240px]">
        <div
          className={
            compact ? "mx-auto w-full max-w-[375px] min-w-0" : "min-w-0"
          }
        >
          <GardenWidget
            key={revision}
            source={source}
            scope={`garden-lab-${revision}`}
          />
        </div>
        <aside className="min-w-0 space-y-3 rounded-lg border border-border p-3">
          <h3 className="text-sm font-medium">Propriedades</h3>
          <GardenProperties source={source} onChange={setSource} />
        </aside>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={!parseGardenBlock(source).ok}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(
              "\x60\x60\x60garden\n" + source + "\n\x60\x60\x60",
            );
            setCopyStatus("Markdown copiado");
          } catch {
            setCopyStatus("Não foi possível copiar");
          }
        }}
      >
        Copiar Garden Markdown
      </Button>
      <span role="status" className="text-xs text-muted-foreground">
        {copyStatus}
      </span>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">
          JSON editável
        </summary>
        <textarea
          aria-label="JSON do componente"
          spellCheck={false}
          value={source}
          onChange={(event) => setSource(event.target.value)}
          className="mt-2 min-h-48 w-full rounded-lg border border-border bg-muted p-3 font-mono text-sm"
        />
      </details>
    </section>
  );
}
