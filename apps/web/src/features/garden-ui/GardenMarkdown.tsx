import { createContext, useMemo, type CSSProperties } from 'react';
import { z } from 'zod';

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const themeSchema = z.object({ type: z.literal('theme'), primary: hex, primaryForeground: hex, card: hex.optional(), foreground: hex.optional(), muted: hex.optional(), mutedForeground: hex.optional(), border: hex.optional(), chart: z.array(hex).max(4).optional() }).strict();
export function readTheme(source: string) {
  try { const value: unknown = JSON.parse(source); return themeSchema.safeParse(value); } catch { return undefined; }
}
export function themeStyle(theme: z.infer<typeof themeSchema>): CSSProperties {
  const tokens: Record<string, string> = { '--primary': theme.primary, '--primary-foreground': theme.primaryForeground, '--ring': theme.primary, '--jardim-brand-readable': theme.primary, '--chart-1': theme.primary, '--reader-accent': theme.primary, '--reader-ink': theme.foreground ?? theme.primary };
  const optional = { '--card': theme.card, '--card-foreground': theme.foreground, '--foreground': theme.foreground, '--muted': theme.muted, '--muted-foreground': theme.mutedForeground, '--border': theme.border };
  for (const [key, value] of Object.entries(optional)) if (value) tokens[key] = value;
  theme.chart?.forEach((color, index) => { tokens[`--chart-${index + 2}`] = color; });
  return tokens as CSSProperties;
}
import { gardenMarkdownParts } from '../../utils/markdown-engine';
import { GardenWidget } from './GardenWidget';

export const GardenScope = createContext<string | undefined>(undefined);

export function GardenMarkdown({ source, scope }: { source: string; scope?: string }) {
  const parts = useMemo(() => gardenMarkdownParts(source), [source]);
  const ids = new Set<string>();
  const theme = parts.flatMap(part => { if (part.type !== 'garden') return []; const result = readTheme(part.source); return result?.success ? [result.data] : []; })[0];
  const style = theme ? themeStyle(theme) : undefined;
  return (
    <>
      {parts.map((part, i) => {
        if (part.type === 'html')
          return <div key={i} dangerouslySetInnerHTML={{ __html: part.html }} />;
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
          <div key={typeof id === 'string' ? 'widget:' + id : i} className="not-prose min-w-0" style={style}>
            <GardenWidget source={part.source} scope={scope} />
          </div>
        );
      })}
    </>
  );
}
