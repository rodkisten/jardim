import { createContext, useMemo } from 'react';
import { gardenMarkdownParts } from '../../utils/markdown-engine';
import { GardenWidget } from './GardenWidget';

export const GardenScope = createContext<string | undefined>(undefined);

export function GardenMarkdown({ source, scope }: { source: string; scope?: string }) {
  const parts = useMemo(() => gardenMarkdownParts(source), [source]);
  const ids = new Set<string>();
  return (
    <>
      {parts.map((part, i) => {
        if (part.type === 'html')
          return <div key={i} dangerouslySetInnerHTML={{ __html: part.html }} />;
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
          <GardenWidget
            key={typeof id === 'string' ? 'widget:' + id : i}
            source={part.source}
            scope={scope}
          />
        );
      })}
    </>
  );
}
