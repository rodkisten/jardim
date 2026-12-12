import { formatDisplayDate } from "../../../utils/display-date";
import { Clock, Film, Star } from "lucide-react";
import type { ActivityRecord } from "../lib/types";

export function MediaMetadata({ item }: { item: ActivityRecord }) {
  const media = item.mediaMetadata;
  if (!media) return null;
  return (
    <section
      aria-label="Informações cinematográficas"
      className="space-y-2 rounded-xl bg-muted/40 p-3 text-sm"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {media.titleType && (
          <span className="inline-flex items-center gap-1">
            <Film className="size-3.5" />
            {media.titleType}
          </span>
        )}
        {media.year && <span>{media.year}</span>}
        {media.runtimeMinutes && (
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" />
            {media.runtimeMinutes} min
          </span>
        )}
        {media.imdbRating !== undefined && (
          <span className="inline-flex items-center gap-1 font-medium text-foreground">
            <Star className="size-3.5" />
            {media.imdbRating.toFixed(1)}/10 IMDb
          </span>
        )}
      </div>
      {media.originalTitle && (
        <p className="break-words font-medium">{media.originalTitle}</p>
      )}
      {!!media.genres?.length && (
        <div className="flex flex-wrap gap-1">
          {media.genres.map((genre) => (
            <span
              key={genre}
              className="rounded-md border border-border px-2 py-0.5 text-xs"
            >
              {genre}
            </span>
          ))}
        </div>
      )}
      {!!media.directors?.length && (
        <p className="break-words text-xs text-muted-foreground">
          Direção: {media.directors.join(", ")}
        </p>
      )}
      {media.ratedDate && (
        <p className="text-xs text-muted-foreground">
          Avaliado em{" "}
          <time dateTime={media.ratedDate}>
            {formatDisplayDate(media.ratedDate + "T12:00:00Z", {
              mode: "date",
              timeZone: "UTC",
            })}
          </time>
        </p>
      )}
    </section>
  );
}
