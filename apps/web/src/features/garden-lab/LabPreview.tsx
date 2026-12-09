import { useState } from 'react';
import { GardenWidget } from '../garden-ui/GardenWidget';
import { gardenTemplates } from '../garden-ui/catalog';

export function LabPreview({ index }: { index: number }) {
  const template = gardenTemplates[index];
  const [id] = useState(() => crypto.randomUUID());
  const source = JSON.stringify({ version: 1, id, ...template.block }, null, 2);
  return (
    <section className="min-w-0 space-y-4 rounded-xl border border-border p-4">
      <h2 className="font-semibold">{template.label}</h2>
      <GardenWidget source={source} scope="garden-lab" />
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">JSON</summary>
        <pre className="mt-2 overflow-auto rounded-lg bg-muted p-3 text-xs">{source}</pre>
      </details>
    </section>
  );
}
