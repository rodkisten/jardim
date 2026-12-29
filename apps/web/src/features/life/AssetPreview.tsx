import { VoicePlayer } from "../../components/VoicePlayer";
import { ImageViewer } from "../../components/ImageViewer";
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
      return <ImageViewer url={url} name={asset.name} />;
    case "video":
      return <GardenTweetVideo src={url} ratio={16 / 9} />;
    case "audio":
      return <VoicePlayer id={asset.id} url={url} localOnly />;
    case "document":
      return null;
  }
}
