import { useEffect, useRef, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { ArrowLeft, ArrowRight, Download, FileText, Trash2, X } from "lucide-react";
import type { LifeAsset } from "./asset-domain";
import { AssetPreview } from "./AssetPreview";
import { kindLabels } from "./AssetCard";
import { useAssetUrl } from "./useAssetUrl";
import { removeAsset } from "./asset-storage";

export function AssetViewer({ asset, position, total, hasPrevious, hasNext, onPrevious, onNext, onClose, onMemory }: {
  asset: LifeAsset;
  position: number;
  total: number;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onClose: () => void;
  onMemory?: () => void;
}) {
  const url = useAssetUrl(asset.blob);
  const heading = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { heading.current?.focus(); }, [asset.id]);
  async function remove() {
    if (!window.confirm("Remover este arquivo do acervo local?")) return;
    setBusy(true);
    try { await removeAsset(asset.id); onClose(); }
    catch { setError("Não foi possível remover o arquivo."); }
    finally { setBusy(false); }
  }
  return (
    <section aria-label="Visualizador de mídia" className="min-w-0 space-y-4 rounded-2xl border border-border/70 bg-card p-3 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" className="size-11" aria-label="Fechar visualizador" onClick={onClose} disabled={busy}><X className="size-5" /></Button>
        <p role="status" className="text-xs tabular-nums text-muted-foreground">{position} de {total}</p>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" className="size-11" aria-label="Arquivo anterior" disabled={!hasPrevious || busy} onClick={onPrevious}><ArrowLeft className="size-4" /></Button>
          <Button variant="outline" size="icon" className="size-11" aria-label="Próximo arquivo" disabled={!hasNext || busy} onClick={onNext}><ArrowRight className="size-4" /></Button>
        </div>
      </div>
      <h3 ref={heading} tabIndex={-1} className="break-all font-medium outline-none">{asset.name}</h3>
      <div className="min-w-0 overflow-hidden rounded-xl bg-background p-2">
        {asset.kind === "document" ? <div className="flex min-h-32 flex-col items-center justify-center gap-2 text-muted-foreground"><FileText className="size-10" /><p className="text-sm">Documento disponível para download</p></div> :
          url ? <AssetPreview asset={asset} url={url} /> : <p role="status" className="p-6 text-center text-sm text-muted-foreground">Abrindo mídia…</p>}
      </div>
      <p className="text-xs text-muted-foreground">{kindLabels[asset.kind]} · {(asset.size / 1048576).toFixed(1)} MiB</p>
      <div className="flex flex-wrap items-center gap-2">
        {url && <a href={url} download={asset.name} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-primary focus-visible:ring-2 focus-visible:ring-ring"><Download className="size-4" /> Baixar</a>}
        {onMemory && <Button variant="outline" className="min-h-11" disabled={busy} onClick={onMemory}>Abrir lembrança</Button>}
        <Button variant="ghost" size="icon" className="ml-auto size-11 text-muted-foreground" aria-label={"Remover " + asset.name} disabled={busy} onClick={() => void remove()}><Trash2 className="size-4" /></Button>
      </div>
      {error && <p role="alert" className="text-sm">{error}</p>}
    </section>
  );
}
