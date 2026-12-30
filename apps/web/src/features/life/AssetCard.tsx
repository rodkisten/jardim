import { useState } from "react";
import { FileText, Image as ImageIcon, Mic, Play } from "lucide-react";
import type { LifeAsset } from "./asset-domain";
import { useAssetUrl } from "./useAssetUrl";

export const kindLabels = { image: "Foto", video: "Vídeo", audio: "Áudio", document: "Documento" };

export function AssetCard({ asset, onSelect }: { asset: LifeAsset; onSelect: () => void }) {
  const Icon = asset.kind === "audio" ? Mic : asset.kind === "video" ? Play : asset.kind === "image" ? ImageIcon : FileText;
  return (
    <button type="button" onClick={onSelect} aria-label={"Abrir " + asset.name}
      className="group relative flex aspect-square min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-card outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {asset.kind === "image" ? <PhotoTile asset={asset} /> : <Icon aria-hidden="true" className="size-9 text-muted-foreground" />}
      <span className="absolute inset-x-0 bottom-0 bg-black/65 px-2 py-2 text-left text-white">
        <span className="block truncate text-xs font-medium">{asset.name}</span>
        <span className="block text-[10px] text-white/80">{kindLabels[asset.kind]}</span>
      </span>
    </button>
  );
}

function PhotoTile({ asset }: { asset: LifeAsset }) {
  const url = useAssetUrl(asset.blob);
  const [failed, setFailed] = useState(false);
  return url && !failed ? <img src={url} alt="" loading="lazy" decoding="async"
    onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" /> :
    <ImageIcon aria-hidden="true" className="size-8 text-muted-foreground" />;
}
