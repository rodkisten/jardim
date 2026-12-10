import { GardenInlineProvider } from './inline-editing';
import { useMemo } from 'react';
import { AlertCircle, ChevronDown } from 'lucide-react';
import { Frame } from './widget-shared';
import { parseGardenBlock } from './schema';
import { RenderBlock } from './GardenRenderer';
import './garden-ui.css';
export function GardenWidget({
  source,
  scope,
  onChange,
}: {
  source: string;
  scope?: string;
  onChange?: (source: string) => void;
}) {
  const result = useMemo(() => parseGardenBlock(source), [source]);
  if (!result.ok)
    return (
      <Frame title="Bloco Garden UI inválido" icon={<AlertCircle />} tone="error">
        <div role="status" className="break-words text-muted-foreground">
          {result.message}
        </div>
        <details>
          <summary className="garden-ui-accordion-trigger">
            Ver código original <ChevronDown size={16} />
          </summary>
          <pre className="garden-ui-code">{source}</pre>
        </details>
      </Frame>
    );
  const update = (path: string, value: unknown) => {
    const draft = structuredClone(result.block);
    const keys = path.split('.');
    let target: unknown = draft;
    for (const key of keys.slice(0, -1)) {
      if (!target || typeof target !== 'object' || !Object.hasOwn(target, key)) return;
      target = (target as Record<string, unknown>)[key];
    }
    const last = keys.at(-1);
    if (
      !last ||
      !target ||
      typeof target !== 'object' ||
      ['__proto__', 'constructor', 'prototype', 'id', 'type', 'version'].includes(last)
    )
      return;
    (target as Record<string, unknown>)[last] = value;
    const next = JSON.stringify(draft, null, 2);
    if (parseGardenBlock(next).ok) onChange?.(next);
  };
  const widget = (
    <RenderBlock
      key={JSON.stringify([scope, result.block.id, result.block.type])}
      block={result.block}
      scope={scope}
    />
  );
  return onChange ? <GardenInlineProvider update={update}>{widget}</GardenInlineProvider> : widget;
}
