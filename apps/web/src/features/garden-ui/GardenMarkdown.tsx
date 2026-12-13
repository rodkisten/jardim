import { ScriptureHtml } from "./ScriptureHtml";
import { Attachment } from "../../components/Attachment";
import { SocialPreview } from "../editor/components/CulturalEmbedNode";
import { parseSocialMarker } from "../../utils/social-marker";
import { GardenCodeBlock } from "./GardenCodeBlock";
import { useMountTiming } from "../../app/observability/useMountTiming";
import { createContext, useMemo, type CSSProperties } from "react";
import { readTheme, themeStyle } from "./theme-tokens";
export { readTheme, themeSchema, themeStyle } from "./theme-tokens";
import { gardenMarkdownParts } from "../../utils/markdown-engine";
import { useNearViewport } from "../../hooks/useNearViewport";
import { GardenWidget } from "./GardenWidget";

function MeasuredGardenWidget({
  source,
  scope,
}: {
  source: string;
  scope?: string;
}) {
  useMountTiming("garden.mount", true);
  return <GardenWidget source={source} scope={scope} />;
}

function ProgressiveGardenWidget({
  source,
  scope,
}: {
  source: string;
  scope?: string;
}) {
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

function scriptureStyle(color: string) {
  const [r, g, b] = [1, 3, 5].map((offset) =>
    parseInt(color.slice(offset, offset + 2), 16),
  );
  if (r > b && b > g) return r - b > 25 ? "highlight" : "double";
  if (b > r && b > g) return r > g ? "double" : "hand";
  if (g > r && g > b) return "brush";
  return "pencil";
}

export const GardenScope = createContext<string | undefined>(undefined);

export function GardenMarkdown({
  source,
  scope,
  animateTheme = false,
}: {
  source: string;
  scope?: string;
  animateTheme?: boolean;
}) {
  const parts = useMemo(() => gardenMarkdownParts(source), [source]);
  const ids = new Set<string>();
  const theme = parts.flatMap((part) => {
    if (part.type !== "garden") return [];
    const result = readTheme(part.source);
    return result?.success ? [result.data] : [];
  })[0];
  const style = theme ? themeStyle(theme, animateTheme) : undefined;
  return (
    <>
      {parts.map((part, i) => {
        if (part.type === "html")
          return (
            <div
              key={i}
              className="jardim-editorial-text"
              data-scripture-stroke={
                theme ? scriptureStyle(theme.primary) : "pencil"
              }
              style={
                theme
                  ? ({ "--editorial-accent": theme.primary } as CSSProperties)
                  : undefined
              }
            >
              <ScriptureHtml html={part.html} />
            </div>
          );
        if (part.type === "media") return <Attachment key={i} id={part.id} />;
        if (part.type === "social") {
          const marker = parseSocialMarker(part.source);
          return marker ? (
            <div key={i} className="not-prose my-2">
              <SocialPreview {...marker} />
            </div>
          ) : null;
        }
        if (part.type === "mermaid" || part.type === "code")
          return (
            <GardenCodeBlock
              key={i}
              source={part.source}
              language={part.type === "mermaid" ? "mermaid" : part.language}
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
        if (typeof id === "string") {
          if (ids.has(id))
            return (
              <div
                key={i}
                role="status"
                className="rounded-lg border p-3 text-sm"
              >
                ID Garden UI duplicado: {id}
                <pre>{part.source}</pre>
              </div>
            );
          ids.add(id);
        }
        return (
          <div
            key={typeof id === "string" ? "widget:" + id : i}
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
