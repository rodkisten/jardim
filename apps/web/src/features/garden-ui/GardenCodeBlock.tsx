import { Snippet } from "../../components/Snippet";
import { TechnicalContent } from "../../components/TechnicalContent";

export function GardenCodeBlock({
  source,
  language,
}: {
  source: string;
  language: string;
}) {
  return (
    <div
      className="not-prose garden-theme-scope min-w-0"
      data-garden-code={language}
    >
      {["mermaid", "math", "latex"].includes(language) ? (
        <TechnicalContent source={source} language={language} />
      ) : (
        <Snippet code={source} language={language} />
      )}
    </div>
  );
}
