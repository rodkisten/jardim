import { useState } from "react";
import { Image } from "lucide-react";
import { useModules } from "../../../hooks/useModules";
import { isPreview } from "../../../utils/preview";
import { useActivityPreview } from "../hooks/useActivityPreview";
import type { ActivityPresentation } from "../lib/presentation";
import type { ActivityRecord } from "../lib/types";
import { ActivityActions } from "./ActivityActions";
import { ActivityThumbnail } from "./ActivityThumbnail";

export function ActivityContent({
  item,
  presentation,
}: {
  item: ActivityRecord;
  presentation: ActivityPresentation;
}) {
  const { richCards, providers } = useModules();
  const [requested, setRequested] = useState(false);
  const allowed =
    !isPreview &&
    richCards &&
    providers[presentation.provider] &&
    Boolean(presentation.previewUrl);
  const active = allowed && Boolean(presentation.automatic || requested);
  const { ref, metadata, loading } = useActivityPreview(
    presentation.previewUrl,
    active,
  );
  const origin = presentation.href
    ? new URL(presentation.href).origin + "/"
    : undefined;
  const site = useActivityPreview(origin, Boolean(origin));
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
  const body = (
    <>
      <ActivityThumbnail
        kind={presentation.kind}
        wide={presentation.provider === "YouTube"}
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
          <span className="block break-all text-xs leading-relaxed text-muted-foreground">
            {presentation.context}
          </span>
        )}
        {description && (
          <span className="line-clamp-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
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
      <div className="flex min-w-0 items-start gap-2">
        <div
          className={
            presentation.provider === "YouTube"
              ? "flex min-w-0 flex-1 flex-col gap-2"
              : "flex min-w-0 flex-1 items-start gap-3"
          }
        >
          {body}
        </div>
        <ActivityActions item={item} href={presentation.href} />
      </div>
      {allowed && !active && (
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-md px-1 py-1 text-xs text-primary focus-visible:ring-2 focus-visible:ring-primary"
          onClick={() => setRequested(true)}
        >
          <Image className="size-3.5" /> Carregar preview
        </button>
      )}
    </div>
  );
}
