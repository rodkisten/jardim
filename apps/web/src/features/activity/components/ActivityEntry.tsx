import type { CSSProperties } from "react";
import { DisplayDate } from "../../../components/DisplayDate";
import type { ActivityRecord } from "../lib/types";
import { describeActivity, kindLabels } from "../lib/presentation";
import { ActivityContent } from "./ActivityContent";
import { TmdbCard } from "./TmdbCard";
import { MediaMetadata } from "./MediaMetadata";

export function ActivityEntry({ item }: { item: ActivityRecord }) {
  const presentation = describeActivity(item);

  const tone = presentation.provider === "YouTube" ? "#e5484d" : presentation.kind === "repository" || presentation.kind === "code" ? "#a1a1aa" : "#8b8b96";

  return (
    <article
      className="space-y-2.5 rounded-2xl border border-border/70 bg-card p-3 sm:p-4"
      style={{ backgroundImage: `radial-gradient(ellipse 65% 85% at 0% 0%, color-mix(in srgb, ${tone} 10%, transparent), transparent 75%)` } as CSSProperties}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="min-w-0 break-words">
          <span className="font-medium text-foreground">{item.product}</span>
          <span aria-hidden="true"> · </span>
          {kindLabels[presentation.kind]}
        </span>
        <time dateTime={item.observedAt}>
          <DisplayDate value={item.observedAt} />
        </time>
      </header>

      <ActivityContent key={item.url} item={item} presentation={presentation} />
      <MediaMetadata item={item} />
      {item.source === "imdb" && <TmdbCard key={item.url} url={item.url} />}
    </article>
  );
}
