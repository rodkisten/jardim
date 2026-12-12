import { EditableText, EditableNumber, EditableImage } from "../inline-editing";
import { Frame } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function MusicTrackCard({
  block,
}: {
  block: MusicBlockOf<"music-track-card">;
}) {
  return (
    <Frame title={block.title}>
      <div className="flex items-center gap-3">
        {block.track.artwork && (
          <EditableImage
            path="track.artwork"
            className="size-16 rounded-lg object-cover"
            value={block.track.artwork}
          />
        )}
        <div className="min-w-0">
          <strong>
            <EditableText path="track.title" value={block.track.title} />
          </strong>
          <p className="text-muted-foreground">
            <EditableText path="track.artist" value={block.track.artist} /> ·{" "}
            <EditableText path="track.album" value={block.track.album ?? ""} />
          </p>
          {block.plays !== undefined && (
            <p>
              <EditableNumber path="plays" value={block.plays} /> reproduções
            </p>
          )}
          {block.track.spotifyUrl && (
            <a href={block.track.spotifyUrl} target="_blank" rel="noreferrer">
              Spotify
            </a>
          )}
        </div>
      </div>
    </Frame>
  );
}
