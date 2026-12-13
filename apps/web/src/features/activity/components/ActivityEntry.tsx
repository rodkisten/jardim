import { useState } from "react";
import { DisplayDate } from "../../../components/DisplayDate";
import type { ActivityRecord } from "../lib/types";
import { describeActivity, kindLabels } from "../lib/presentation";
import { ActivityContent } from "./ActivityContent";
import { TmdbCard } from "./TmdbCard";
import { MediaMetadata } from "./MediaMetadata";

export function ActivityEntry({ item }: { item: ActivityRecord }) {
  const presentation = describeActivity(item);

  const [iconAsset, setIconAsset] = useState<string>();
  const ambient = iconAsset && /^\/v2\/preview-assets\/[a-f0-9]{64}$/.test(iconAsset)
    ? `${iconAsset}?preset=ambient`
    : undefined;

  return (
    <article
      className="space-y-2.5 rounded-2xl border border-border/70 bg-card p-3 sm:p-4"
      style={ambient ? {
        backgroundImage: `linear-gradient(110deg, transparent, var(--card) 75%), url("${ambient}")`,
        backgroundSize: "100% 100%, 120px 100px",
        backgroundPosition: "left top",
        backgroundRepeat: "no-repeat",
        backgroundBlendMode: "normal, soft-light",
      } : undefined}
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

      <ActivityContent key={item.url} item={item} presentation={presentation} onIconAsset={setIconAsset} />
      <MediaMetadata item={item} />
      {item.source === "imdb" && <TmdbCard key={item.url} url={item.url} />}
    </article>
  );
}
