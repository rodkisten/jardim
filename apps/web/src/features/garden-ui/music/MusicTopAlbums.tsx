import { EditableText, EditableNumber } from "../inline-editing";
import { Frame } from "../widget-shared";
import type { MusicBlockOf } from "./schema";

export function MusicTopAlbums({
  block,
}: {
  block: MusicBlockOf<"music-top-albums">;
}) {
  return (
    <Frame title={block.title}>
      <ol className="space-y-2">
        {block.albums
          .map((album, index) => ({ album, index }))
          .sort((a, b) => b.album.plays - a.album.plays)
          .map(({ album: a, index }, i) => (
            <li key={a.id} className="flex items-center gap-2">
              <span className="text-muted-foreground">{i + 1}</span>
              {a.artwork && (
                <img
                  src={a.artwork}
                  alt=""
                  loading="lazy"
                  className="size-10 rounded object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <strong>
                  <EditableText
                    path={`albums.${index}.title`}
                    value={a.title}
                  />
                </strong>
                <p className="text-xs text-muted-foreground">
                  <EditableText
                    path={`albums.${index}.artist`}
                    value={a.artist}
                  />
                </p>
              </div>
              <span>
                <EditableNumber
                  path={`albums.${index}.plays`}
                  value={a.plays}
                />
              </span>
            </li>
          ))}
      </ol>
    </Frame>
  );
}
