import { useEffect } from "react";
import { useModules } from "../../../hooks/useModules";
import { isPreview } from "../../../utils/preview";
import { useActivityPreview } from "../hooks/useActivityPreview";
import type { ActivityPresentation } from "../lib/presentation";
import type { ActivityRecord } from "../lib/types";
import { ActivityActions } from "./ActivityActions";
import { ActivityThumbnail } from "./ActivityThumbnail";

function getOrigin(url: string) {
  try {
    return new URL(url).origin + "/";
  } catch {
    return undefined;
  }
}

export function ActivityContent({
  item,
  presentation,
  onIconAsset,
}: {
  item: ActivityRecord;
  presentation: ActivityPresentation;
  onIconAsset?: (asset: string | undefined) => void;
}) {
  const { richCards, providers } = useModules();
  const allowed =
    !isPreview &&
    richCards &&
    providers[presentation.provider] &&
    Boolean(presentation.previewUrl);
  const active = allowed;
  const { ref, metadata, loading } = useActivityPreview(
    presentation.previewUrl,
    active,
    presentation.previewUrl === item.url ? item.preview : undefined,
  );
  const origin = presentation.previewUrl ? getOrigin(presentation.previewUrl) : undefined;
  const site = useActivityPreview(origin, allowed && Boolean(origin) && !metadata?.iconAsset);
  const iconAsset = site.metadata?.iconAsset ?? metadata?.iconAsset;
  useEffect(() => {
    onIconAsset?.(iconAsset);
  }, [iconAsset, onIconAsset]);
  const title =
    presentation.context || presentation.kind === "repository"
      ? presentation.title
      : metadata?.title && metadata.title !== metadata.host
        ? metadata.title
        : presentation.title;
  const description =
    presentation.kind === "file" || presentation.kind === "folder"
      ? undefined
      : metadata?.description;
  const wide = presentation.provider === "YouTube";
  const body = (
    <>
      <ActivityThumbnail
        kind={presentation.kind}
        wide={wide}
        image={metadata?.image}
        imageAsset={metadata?.imageAsset}
        iconAsset={site.metadata?.iconAsset ?? metadata?.iconAsset}
        loading={loading}
        icon={site.metadata?.icon ?? metadata?.icon}
      />
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex items-start gap-1.5">
          <span className="line-clamp-3 min-w-0 flex-1 break-words text-sm font-semibold leading-snug sm:text-base">
            {title}
          </span>
        </span>
        {presentation.context && (
          <span className="block truncate text-xs leading-relaxed text-muted-foreground">
            {presentation.context}
          </span>
        )}
        {description && (
          <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {description}
          </span>
        )}
        {!presentation.context &&
          title !== presentation.title &&
          !description && (
            <span className="line-clamp-2 break-words text-xs text-muted-foreground">
              {presentation.title}
            </span>
          )}
        {presentation.host !== item.product && (
          <span className="block truncate text-[11px] text-muted-foreground">
            {presentation.host}
          </span>
        )}
      </span>
    </>
  );
  return (
    <div ref={ref} className="min-w-0 space-y-2">
      <div ref={site.ref} className="h-px" />
      <div className="relative flex min-w-0 items-start gap-2">
        <div
          className={
            wide
              ? "flex w-full min-w-0 flex-col gap-2"
              : "flex min-w-0 flex-1 items-start gap-3"
          }
        >
          {body}
        </div>
        <div className={wide ? "absolute right-2 top-2 z-10 rounded-lg bg-black/65 text-white backdrop-blur-sm" : "shrink-0"}>
          <ActivityActions item={item} href={presentation.href} overlay={wide} />
        </div>
      </div>
    </div>
  );
}
