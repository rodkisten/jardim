import { useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@rodkisten/girassol/react";
import { ArrowLeft, ArrowRight, Download, FileText, Trash2, X } from "lucide-react";
import type { LifeAsset } from "./asset-domain";
import { AssetPreview } from "./AssetPreview";
import { LifeAssetOcr } from "./LifeAssetOcr";
import { kindLabels } from "./AssetCard";
import { useAssetResource } from "./useAssetUrl";
import { removeAsset } from "./asset-storage";
import { gallerySwipe } from "./gallery-gesture";
import { verifyLifeMediaCopy } from "./life-media-recovery";

export function AssetViewer({ asset, position, total, hasPrevious, hasNext, onPrevious, onNext, onClose, onMemory }: {
  asset: LifeAsset; position: number; total: number;
  hasPrevious: boolean; hasNext: boolean;
  onPrevious: () => void; onNext: () => void; onClose: () => void; onMemory?: () => void;
}) {
  const resource = useAssetResource(asset.blob);
  const heading = useRef<HTMLHeadingElement>(null);
  const touch = useRef<{ x: number; y: number; time: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const removing = useRef(false);
  const [error, setError] = useState("");
  const [cloudMessage, setCloudMessage] = useState("");
  const reduced = useReducedMotion();
  function step(direction: number) {
    if (removing.current) return;
    setError("");
    setCloudMessage("");
    if (direction < 0 && hasPrevious) onPrevious();
    if (direction > 0 && hasNext) onNext();
  }
  async function verifyCopy() {
    if (removing.current) return;
    removing.current = true;
    setBusy(true);
    setError("");
    setCloudMessage("Verificando arquivo privado…");
    try {
      const result = await verifyLifeMediaCopy(asset.id);
      setCloudMessage(result === "restored"
        ? "Cópia local recuperada do R2 e SHA-256 confirmado."
        : "Cópias local e R2 verificadas por SHA-256.");
    } catch {
      setCloudMessage("");
      setError("Não foi possível verificar a cópia. Sincronize e revise pendências; o arquivo não foi substituído.");
    } finally {
      removing.current = false;
      setBusy(false);
    }
  }
  async function remove() {
    if (removing.current || !window.confirm("Remover este arquivo do acervo local?")) return;
    removing.current = true;
    setBusy(true);
    try { await removeAsset(asset.id); onClose(); }
    catch { setError("Não foi possível remover o arquivo."); }
    finally { removing.current = false; setBusy(false); }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-background" />
        <Dialog.Content data-ph-no-capture
          onOpenAutoFocus={(event) => { event.preventDefault(); heading.current?.focus(); }}
          onEscapeKeyDown={(event) => { if (removing.current) event.preventDefault(); }}
          onPointerDownOutside={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (asset.kind !== "image" && asset.kind !== "document") return;
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault(); step(event.key === "ArrowLeft" ? -1 : 1);
            }
          }}
          className="fixed inset-0 z-[71] flex h-dvh w-full min-w-0 flex-col overflow-hidden bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-foreground outline-none">
          <Dialog.Description className="sr-only">Galeria privada. Use os botões anterior e próximo. Em fotos, deslize horizontalmente.</Dialog.Description>
          <header className="flex shrink-0 items-center gap-2 border-b border-border/60 px-3 py-2">
            <Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Fechar galeria" onClick={onClose} disabled={busy}><X className="size-5" /></Button>
            <div className="min-w-0 flex-1 text-center">
              <Dialog.Title ref={heading} tabIndex={-1} className="truncate text-sm font-medium outline-none">{asset.name}</Dialog.Title>
              <p role="status" className="text-xs tabular-nums text-muted-foreground">{position} de {total}</p>
            </div>
            <span className="size-11 shrink-0" aria-hidden="true" />
          </header>
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto overscroll-contain px-3 py-2"
            onTouchStart={(event) => {
              touch.current = asset.kind === "image" && event.touches.length === 1 ?
                { x: event.touches[0].clientX, y: event.touches[0].clientY, time: Date.now() } : null;
            }}
            onTouchMove={(event) => { if (event.touches.length !== 1) touch.current = null; }}
            onTouchCancel={() => { touch.current = null; }}
            onTouchEnd={(event) => {
              const start = touch.current;
              touch.current = null;
              if (!start || event.touches.length || !event.changedTouches[0]) return;
              const point = event.changedTouches[0];
              step(gallerySwipe(point.clientX - start.x, point.clientY - start.y, Date.now() - start.time));
            }}>
            <motion.div key={asset.id} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }}
              transition={{ duration: reduced ? 0 : 0.18 }} className="max-h-full w-full min-w-0 max-w-3xl">
              {asset.kind === "document" ? <div className="flex min-h-32 flex-col items-center justify-center gap-3 text-muted-foreground"><FileText className="size-12" /><p className="text-sm">Documento disponível para download</p></div> :
                resource.failed ? <p role="alert" className="p-6 text-center text-sm">Não foi possível abrir o arquivo local. Não apague a mídia.</p> :
                resource.url ? <AssetPreview asset={asset} url={resource.url} fullscreen /> :
                <p role="status" className="p-6 text-center text-sm text-muted-foreground">Abrindo mídia…</p>}
            </motion.div>
          </div>
          <footer className="shrink-0 space-y-2 border-t border-border/60 bg-background px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" size="icon" className="size-11" aria-label="Arquivo anterior" disabled={!hasPrevious || busy} onClick={() => step(-1)}><ArrowLeft className="size-5" /></Button>
              <p className="text-xs text-muted-foreground">{kindLabels[asset.kind]} · {(asset.size / 1048576).toFixed(1)} MiB</p>
              <Button variant="outline" size="icon" className="size-11" aria-label="Próximo arquivo" disabled={!hasNext || busy} onClick={() => step(1)}><ArrowRight className="size-5" /></Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {resource.url && <a href={resource.url} download={asset.name} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-primary focus-visible:ring-2 focus-visible:ring-ring"><Download className="size-4" /> Baixar</a>}
              {onMemory && <Button variant="outline" className="min-h-11" disabled={busy} onClick={onMemory}>Abrir lembrança</Button>}
              <Button variant="ghost" size="icon" className="ml-auto size-11 text-muted-foreground" aria-label={"Remover " + asset.name} disabled={busy} onClick={() => void remove()}><Trash2 className="size-4" /></Button>
            </div>
            <Button variant="outline" className="min-h-11 w-full" disabled={busy} onClick={() => void verifyCopy()}>Verificar e recuperar cópia R2</Button>
            {cloudMessage && <p role="status" className="text-xs">{cloudMessage}</p>}
            {asset.kind === "image" && <LifeAssetOcr key={asset.id} asset={asset} />}
            {error && <p role="alert" className="text-sm">{error}</p>}
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
