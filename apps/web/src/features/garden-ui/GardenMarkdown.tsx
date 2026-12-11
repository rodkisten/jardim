import { GardenCodeBlock } from './GardenCodeBlock';
import { useMountTiming } from '../../app/observability/useMountTiming';
import { createContext, useMemo, type CSSProperties } from 'react';
import { z } from 'zod';

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const themeSchema = z
  .object({
    type: z.literal('theme'),
    primary: hex,
    primaryForeground: hex,
    card: hex.optional(),
    foreground: hex.optional(),
    muted: hex.optional(),
    mutedForeground: hex.optional(),
    border: hex.optional(),
    chart: z.array(hex).max(4).optional(),
    intensity: z.number().int().min(0).max(35).optional(),
    grain: z.number().int().min(0).max(12).optional(),
  })
  .strict();
export function readTheme(source: string) {
  try {
    const value: unknown = JSON.parse(source);
    return themeSchema.safeParse(value);
  } catch {
    return undefined;
  }
}
export function themeStyle(theme: z.infer<typeof themeSchema>): CSSProperties {
  const palette = {
    primary: theme.primary,
    'primary-foreground': theme.primaryForeground,
    foreground: 'var(--garden-atmosphere-ink, #f5f5f5)',
    card: 'var(--garden-atmosphere-base, #1b1c20)',
    'card-foreground': 'var(--garden-atmosphere-ink, #f5f5f5)',
    muted: 'var(--garden-atmosphere-muted, #303136)',
    'muted-foreground': 'var(--garden-atmosphere-secondary, #bdbdc4)',
    border: 'var(--garden-atmosphere-border, #34353a)',
    ring: theme.primary,
  };
  const tokens: Record<string, string> = {};
  for (const [key, value] of Object.entries(palette)) {
    tokens['--garden-' + key] = value;
    tokens['--' + key] = 'var(--garden-' + key + ')';
  }
  tokens['--garden-atmosphere-intensity'] = (theme.intensity ?? 12) + '%';
  tokens['--garden-atmosphere-grain'] = String((theme.grain ?? 4) / 100);
  tokens['--jardim-brand-readable'] = theme.primary;
  tokens['--reader-ink'] = palette.foreground;
  tokens['--reader-accent'] = theme.primary;
  tokens['--chart-1'] = theme.primary;
  theme.chart?.forEach((color, index) => {
    tokens['--chart-' + (index + 2)] = color;
  });
  return tokens as CSSProperties;
}
import { gardenMarkdownParts } from '../../utils/markdown-engine';
import { useNearViewport } from '../../hooks/useNearViewport';
import { GardenWidget } from './GardenWidget';

function MeasuredGardenWidget({ source, scope }: { source: string; scope?: string }) {
  useMountTiming('garden.mount', true);
  return <GardenWidget source={source} scope={scope} />;
}

function ProgressiveGardenWidget({ source, scope }: { source: string; scope?: string }) {
  const { ref, ready } = useNearViewport<HTMLDivElement>();
  return (
    <div ref={ref} className="min-h-16">
      {ready ? (
        <MeasuredGardenWidget source={source} scope={scope} />
      ) : (
        <div aria-hidden="true" className="h-16 rounded-lg bg-muted/30" />
      )}
    </div>
  );
}

export const GardenScope = createContext<string | undefined>(undefined);

export function GardenMarkdown({ source, scope }: { source: string; scope?: string }) {
  const parts = useMemo(() => gardenMarkdownParts(source), [source]);
  const ids = new Set<string>();
  const theme = parts.flatMap((part) => {
    if (part.type !== 'garden') return [];
    const result = readTheme(part.source);
    return result?.success ? [result.data] : [];
  })[0];
  const style = theme ? themeStyle(theme) : undefined;
  return (
    <>
      {parts.map((part, i) => {
        if (part.type === 'html')
          return <div key={i} dangerouslySetInnerHTML={{ __html: part.html }} />;
        if (part.type === 'mermaid' || part.type === 'code')
          return (
            <GardenCodeBlock
              key={i}
              source={part.source}
              language={part.type === 'mermaid' ? 'mermaid' : part.language}
            />
          );
        if (readTheme(part.source)?.success) return null;
        // Duplicate identities must never share persisted state.
        let id: unknown;
        try {
          id = (JSON.parse(part.source) as { id?: unknown } | null)?.id;
        } catch {
          /* The widget reports parse errors. */
        }
        if (typeof id === 'string') {
          if (ids.has(id))
            return (
              <div key={i} role="status" className="rounded-lg border p-3 text-sm">
                ID Garden UI duplicado: {id}
                <pre>{part.source}</pre>
              </div>
            );
          ids.add(id);
        }
        return (
          <div
            key={typeof id === 'string' ? 'widget:' + id : i}
            className="not-prose min-w-0 garden-theme-scope"
            style={style}
          >
            <ProgressiveGardenWidget source={part.source} scope={scope} />
          </div>
        );
      })}
    </>
  );
}
