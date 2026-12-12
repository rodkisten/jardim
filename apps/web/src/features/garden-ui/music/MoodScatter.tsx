import { useGardenInline } from "../inline-editing";
import { Frame } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function MoodScatter({
  block,
}: {
  block: MusicBlockOf<"mood-scatter">;
}) {
  const editor = useGardenInline();
  return (
    <Frame title={block.title}>
      <div>
        <svg
          viewBox="0 0 240 180"
          className="w-full"
          role="img"
          aria-label="Valência horizontal, energia vertical"
        >
          <path
            d="M20 10V160H230 M125 10V160 M20 85H230"
            stroke="currentColor"
            opacity=".25"
            fill="none"
          />
          {block.points.map((p, i) => (
            <circle
              key={p.id}
              cx={20 + p.valence * 210}
              cy={160 - p.energy * 150}
              r="5"
              onPointerDown={(event) => {
                if (editor)
                  event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerUp={(event) => {
                if (
                  !editor ||
                  !event.currentTarget.hasPointerCapture(event.pointerId)
                )
                  return;
                const svg = event.currentTarget.ownerSVGElement;
                const matrix = svg?.getScreenCTM();
                if (!svg || !matrix) return;
                const point = new DOMPoint(
                  event.clientX,
                  event.clientY,
                ).matrixTransform(matrix.inverse());
                editor.update(
                  `points.${i}.valence`,
                  Math.max(0, Math.min(1, (point.x - 20) / 210)),
                );
              }}
              fill="var(--primary)"
            >
              <title>{p.label}</title>
            </circle>
          ))}
        </svg>
        <p className="text-xs text-muted-foreground">Valência → · Energia ↑</p>
        {editor &&
          block.points.map((point, i) => (
            <label
              key={point.id}
              className="block text-xs text-muted-foreground"
            >
              Valência: {point.label}
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={point.valence}
                className="w-full accent-primary"
                onChange={(event) =>
                  editor.update(
                    `points.${i}.valence`,
                    event.currentTarget.valueAsNumber,
                  )
                }
              />
            </label>
          ))}
      </div>
    </Frame>
  );
}
