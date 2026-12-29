import GardenTweetVideo from "../../components/GardenTweetVideo";
import { type LifeAsset } from "./asset-domain";

export function AssetPreview({
  asset,
  url,
}: {
  asset: LifeAsset;
  url: string;
}) {
  switch (asset.kind) {
    case "image":
      return (
        <img
          src={url}
          alt={asset.name}
          loading="lazy"
          className="max-h-72 w-full rounded-lg object-contain"
        />
      );
    case "video":
      return <GardenTweetVideo src={url} ratio={16 / 9} />;
    case "audio":
      return <audio className="w-full" src={url} controls preload="none" />;
    case "document":
      return null;
  }
}
