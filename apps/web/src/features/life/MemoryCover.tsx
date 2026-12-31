import { useLiveQuery } from "dexie-react-hooks";
import { Image as ImageIcon } from "lucide-react";
import { LocalPhotoTile } from "./AssetCard";
import { lifeDB } from "./store";
import { useNearViewport } from "./useNearViewport";
import { coverCandidateLimit } from "./life-covers";

async function readCover(entryIds: readonly string[]) {
  try {
    const db = lifeDB();
    for (const id of entryIds.slice(0, coverCandidateLimit)) {
      const asset = await db.assets.where("entryId").equals(id)
        .filter((item) => item.kind === "image").first();
      if (asset) return asset;
    }
    return null;
  } catch {
    return null;
  }
}

function CoverPhoto({ entryIds, placeholder }: {
  entryIds: readonly string[];
  placeholder: boolean;
}) {
  const signature = JSON.stringify(entryIds.slice(0, coverCandidateLimit));
  const asset = useLiveQuery(() => readCover(entryIds), [signature]);
  if (!asset) {
    return placeholder ? (
      <div className="grid aspect-[16/9] place-items-center bg-muted/50">
        <ImageIcon aria-hidden="true" className="size-7 text-muted-foreground" />
      </div>
    ) : null;
  }
  return (
    <div className="relative aspect-[16/9] overflow-hidden bg-muted/50">
      <LocalPhotoTile asset={asset} />
    </div>
  );
}

export function MemoryCover({ entryIds, placeholder = false }: {
  entryIds: readonly string[];
  placeholder?: boolean;
}) {
  const { ref, near } = useNearViewport(!placeholder);
  // Stable placeholder dimensions in a chapter grid; reading views omit absent covers.
  const key = JSON.stringify(entryIds.slice(0, coverCandidateLimit));
  return (
    <div ref={ref} className="min-h-px min-w-0 overflow-hidden rounded-2xl" aria-hidden="true">
      {near && entryIds.length ? <CoverPhoto key={key} entryIds={entryIds} placeholder={placeholder} /> :
        placeholder ? <div className="grid aspect-[16/9] place-items-center bg-muted/50">
          <ImageIcon className="size-7 text-muted-foreground" />
        </div> : null}
    </div>
  );
}
