import { gardenComponentIcon } from "../garden-ui/component-icons";
import { useState } from "react";
import { useNearViewport } from "../../hooks/useNearViewport";
import { gardenTemplates } from "../garden-ui/catalog";
import { GardenWidget } from "../garden-ui/GardenWidget";

function Example({ index }: { index: number }) {
  const template = gardenTemplates[index];
  const Icon = gardenComponentIcon(template.block.type);
  const { ref, ready } = useNearViewport<HTMLElement>();
  const [source] = useState(() =>
    JSON.stringify({ version: 1, id: crypto.randomUUID(), ...template.block }),
  );
  return (
    <article
      ref={ref}
      className="min-w-0 space-y-3 rounded-xl border border-border p-4"
    >
      <h3 className="flex items-center gap-2 text-sm font-medium">
        <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
        {template.label}
      </h3>
      {ready ? (
        <GardenWidget source={source} scope="garden-lab-kitchen-sink" />
      ) : (
        <div aria-hidden="true" className="h-24 rounded-lg bg-muted" />
      )}
    </article>
  );
}

export function KitchenSink() {
  return (
    <div className="space-y-6">
      {[...new Set(gardenTemplates.map((template) => template.category))].map(
        (category) => (
          <section key={category} className="space-y-3">
            <h2 className="text-lg font-semibold">{category}</h2>
            <div className="grid gap-3 lg:grid-cols-2">
              {gardenTemplates.map((template, index) =>
                template.category === category ? (
                  <Example key={index} index={index} />
                ) : null,
              )}
            </div>
          </section>
        ),
      )}
    </div>
  );
}
