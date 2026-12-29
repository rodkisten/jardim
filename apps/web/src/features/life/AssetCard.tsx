import { useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { type LifeAsset } from "./asset-domain";
import { AssetPreview } from "./AssetPreview";
import { useAssetUrl } from "./useAssetUrl";
import { removeAsset } from "./asset-storage";

export function AssetCard({ asset }: { asset: LifeAsset }) {
  const url = useAssetUrl(asset.blob);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (!window.confirm("Remover este arquivo do acervo local?")) return;
    try {
      await removeAsset(asset.id);
    } catch {
      setError("Não foi possível remover o arquivo.");
    }
  }

  return (
    <article className="min-w-0 space-y-2 rounded-xl border border-border p-3">
      <p className="break-all text-sm font-medium">{asset.name}</p>
      <p className="text-xs text-muted-foreground">
        {(asset.size / 1024 / 1024).toFixed(1)} MiB
      </p>
      {open && url && <AssetPreview asset={asset} url={url} />}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => setOpen(!open)}>
          {open ? "Fechar" : "Visualizar"}
        </Button>
        {url && (
          <a className="text-sm underline" href={url} download={asset.name}>
            Baixar
          </a>
        )}
        <Button variant="outline" onClick={() => void remove()}>
          Remover
        </Button>
      </div>
      <p role="alert" className="text-xs">
        {error}
      </p>
    </article>
  );
}
