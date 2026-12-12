import { useState } from "react";
import { SpotifyTimelineRow } from "../../../../components/SpotifyTimelineRow";

export function MemoryTrackList({ tracks }: { tracks: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? tracks : tracks.slice(0, 3);
  if (!tracks.length) return null;
  return (
    <div className="space-y-1">
      {visible.map((href) => (
        <SpotifyTimelineRow key={href} href={href} />
      ))}
      {tracks.length > 3 && (
        <button
          type="button"
          aria-expanded={expanded}
          className="w-full rounded-md py-2 text-xs font-medium text-primary"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Mostrar menos" : `Ver mais ${tracks.length - 3} músicas`}
        </button>
      )}
    </div>
  );
}
