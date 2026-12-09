import { memo, Suspense, useMemo } from 'react';
import { AlertCircle, ChevronDown } from 'lucide-react';
import { Frame } from './widget-shared';
import { parseGardenBlock } from './schema';
import { WidgetErrorBoundary } from './WidgetErrorBoundary';
import { WidgetSkeleton } from './WidgetSkeleton';
import { RenderBlock } from './GardenRenderer';
import './garden-ui.css';
export const GardenWidget = memo(function GardenWidget({ source, scope }: { source: string; scope?: string }) {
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
  return (
    <WidgetErrorBoundary key={JSON.stringify([scope, result.block.id, result.block.type])}>
      <Suspense fallback={<WidgetSkeleton type={result.block.type} />}>
      <RenderBlock
        key={JSON.stringify([scope, result.block.id, result.block.type])}
        block={result.block}
        scope={scope}
      />
      </Suspense>
    </WidgetErrorBoundary>
  );
});
