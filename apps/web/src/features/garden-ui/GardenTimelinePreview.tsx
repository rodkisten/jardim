import { useMemo } from 'react';
import { gardenMarkdownParts } from '../../utils/markdown-engine';
import { readTheme, themeStyle } from './GardenMarkdown';
import { GardenWidget } from './GardenWidget';
import { parseGardenBlock } from './schema';

export function GardenTimelinePreview({ source, scope }: { source: string; scope?: string }) {
  const parts = useMemo(() => gardenMarkdownParts(source), [source]);
  const theme = parts.flatMap((part) => {
    if (part.type !== 'garden') return [];
    const result = readTheme(part.source);
    return result?.success ? [result.data] : [];
  })[0];
  const widgets = parts.flatMap((part) => {
    if (part.type !== 'garden' || readTheme(part.source)?.success) return [];
    const result = parseGardenBlock(part.source);
    return result.ok ? [part.source] : [];
  });
  const intro = parts.find((part) => part.type === 'html');
  return (
    <div className="space-y-2 font-sans text-sm">
      {intro?.type === 'html' && (
        <div className="line-clamp-3" dangerouslySetInnerHTML={{ __html: intro.html }} />
      )}
      {widgets.length > 0 && (
        <div
          className="not-prose garden-theme-scope relative max-h-56 overflow-hidden rounded-lg"
          style={theme ? themeStyle(theme) : undefined}
        >
          <div inert>
            <GardenWidget source={widgets[0]!} scope={scope} />
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-card to-transparent" />
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {widgets.length} blocos Garden UI · abra para interagir
      </p>
    </div>
  );
}
