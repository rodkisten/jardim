import { GardenInlineProvider } from "./inline-editing";
import { updateGardenInlineField } from "./inline-update";
import { memo, Suspense, useMemo } from "react";
import { AlertCircle, ChevronDown } from "lucide-react";
import { Frame } from "./widget-shared";
import { parseGardenBlock } from "./schema";
import { DeferredWidget } from "./DeferredWidget";
import { WidgetErrorBoundary } from "./WidgetErrorBoundary";
import { WidgetSkeleton } from "./WidgetSkeleton";
import { RenderBlock } from "./GardenRenderer";
import "./garden-ui.css";
const deferredTypes = new Set([
  "chart",
  "diagram",
  "flowchart",
  "gallery",
  "overview",
  "dashboard",
  "project-board",
  "timeline",
  "calendar",
  "code",
]);

export const GardenWidget = memo(function GardenWidget({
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
      <Frame
        title="Bloco Garden UI inválido"
        icon={<AlertCircle />}
        tone="error"
      >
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
  const identity = JSON.stringify([scope, result.block.id, result.block.type]);
  const widget = (
    <WidgetErrorBoundary key={identity} resetKey={source}>
      <Suspense fallback={<WidgetSkeleton type={result.block.type} />}>
        <RenderBlock block={result.block} scope={scope} />
      </Suspense>
    </WidgetErrorBoundary>
  );
  const rendered =
    !onChange && deferredTypes.has(result.block.type) ? (
      <DeferredWidget key={identity} type={result.block.type}>
        {widget}
      </DeferredWidget>
    ) : (
      widget
    );
  if (!onChange) return rendered;
  return (
    <GardenInlineProvider
      update={(path, value) => {
        const next = updateGardenInlineField(result.block, path, value);
        if (!next) return false;
        onChange(next);
        return true;
      }}
    >
      {rendered}
    </GardenInlineProvider>
  );
});
