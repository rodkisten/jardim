import { useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { Download, FileText, Image as ImageIcon, Mic, Play, Trash2 } from "lucide-react";
import type { LifeAsset } from "./asset-domain";
import { AssetPreview } from "./AssetPreview";
import { useAssetUrl } from "./useAssetUrl";
import { removeAsset } from "./asset-storage";

const kindLabels = { image: "Foto", video: "Vídeo", audio: "Áudio", document: "Documento" };
export function AssetCard({ asset }: { asset: LifeAsset }) {
  const url = useAssetUrl(asset.blob);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!window.confirm("Remover este arquivo do acervo local?")) return;
    setBusy(true);
    try { await removeAsset(asset.id); }
    catch { setError("Não foi possível remover o arquivo."); }
    finally { setBusy(false); }
  }
  const Icon = asset.kind === "audio" ? Mic : asset.kind === "video" ? Play : asset.kind === "image" ? ImageIcon : FileText;
  return (
    <article className="min-w-0 overflow-hidden rounded-2xl border border-border/70 bg-card">
      {asset.kind !== "document" && (
        <button type="button" aria-expanded={open} aria-label={(open ? "Fechar " : "Visualizar ") + asset.name}
          onClick={() => setOpen(!open)} className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-muted/60 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {asset.kind === "image" && url && !failed
            ? <img src={url} alt={asset.name} loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover" />
            : <Icon aria-hidden="true" className="size-8 text-muted-foreground" />}
          <span className="absolute bottom-2 right-2 rounded-full bg-background/90 px-3 py-1.5 text-xs text-foreground">{open ? "Fechar" : "Visualizar"}</span>
        </button>
      )}
      {open && url && <div className="min-w-0 p-2"><AssetPreview asset={asset} url={url} /></div>}
      <div className="space-y-2 p-3">
        <p className="line-clamp-2 break-all text-sm font-medium">{asset.name}</p>
        <p className="text-xs text-muted-foreground">{kindLabels[asset.kind]} · {(asset.size / 1048576).toFixed(1)} MiB</p>
        <div className="flex items-center justify-between gap-2">
          {url && <a className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring" href={url} download={asset.name}><Download className="size-4" /> Baixar</a>}
          <Button size="icon" variant="ghost" className="size-11 ml-auto text-muted-foreground" aria-label={"Remover " + asset.name} disabled={busy} onClick={() => void remove()}><Trash2 className="size-4" /></Button>
        </div>
        {error && <p role="alert" className="text-xs">{error}</p>}
      </div>
    </article>
  );
}
