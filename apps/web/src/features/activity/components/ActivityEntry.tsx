import { useState } from "react";
import { DisplayDate } from "../../../components/DisplayDate";
import type { ActivityRecord } from "../lib/types";
import { describeActivity, kindLabels } from "../lib/presentation";
import { ActivityContent } from "./ActivityContent";
import { TmdbCard } from "./TmdbCard";
import { MediaMetadata } from "./MediaMetadata";

export function ActivityEntry({ item }: { item: ActivityRecord }) {
  const presentation = describeActivity(item);

  const [resolvedIconAsset, setIconAsset] = useState<string>();
  const iconAsset = resolvedIconAsset ?? item.preview?.iconAsset;
  const ambient = iconAsset && /^\/v2\/preview-assets\/[a-f0-9]{64}$/.test(iconAsset)
    ? `${iconAsset}?preset=ambient`
    : undefined;

  return (
    <article
      className="relative isolate overflow-hidden space-y-2.5 rounded-2xl border border-border/70 bg-card p-3 sm:p-4"
    >
      {ambient && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 -z-10 w-36 opacity-25"
          style={{
            backgroundImage: `url("${ambient}")`,
            backgroundSize: "cover",
            backgroundPosition: "left center",
            maskImage: "radial-gradient(ellipse 100% 80% at -10% 30%, black 0%, transparent 100%)",
          }}
        />
      )}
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
