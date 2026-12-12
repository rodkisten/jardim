import { EditableText, EditableNumber } from "../inline-editing";
import { Frame } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function MusicLocationMap({
  block,
}: {
  block: MusicBlockOf<"music-location-map">;
}) {
  return (
    <Frame title={block.title}>
      <div>
        <svg
          viewBox="0 0 360 180"
          className="w-full rounded bg-muted"
          role="img"
          aria-label="Distribuição geográfica esquemática"
        >
          {[-90, -45, 0, 45, 90].map((y) => (
            <path
              key={y}
              d={"M0 " + (90 - y) + "H360"}
              stroke="currentColor"
              opacity=".15"
            />
          ))}
          {block.locations.map((l) => (
            <circle
              key={l.id}
              cx={180 + l.longitude}
              cy={90 - l.latitude}
              r={Math.min(10, 3 + Math.sqrt(l.plays))}
              fill="var(--primary)"
            >
              <title>
                {l.label}: {l.plays}
              </title>
            </circle>
          ))}
        </svg>
        {block.locations.map((l, i) => (
          <p key={l.id} className="text-xs">
            <EditableText path={`locations.${i}.label`} value={l.label} /> ·{" "}
            <EditableNumber path={`locations.${i}.plays`} value={l.plays} />
          </p>
        ))}
      </div>
    </Frame>
  );
}
