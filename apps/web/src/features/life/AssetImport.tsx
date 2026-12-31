import { useRef, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { ChevronDown, FilePlus, Plus } from "lucide-react";
import { ComposerMedia } from "../media/components/ComposerMedia";
import { hasUpdateBlockers, setUpdateBlocker } from "../../utils/update-guard";
import { importAssets } from "./asset-storage";

export function AssetImport({ entryId, autoOpen = false }: { entryId: string; autoOpen?: boolean }) {
  const [open, setOpen] = useState(autoOpen);
  const [pending, setPending] = useState(0);
  const pendingRef = useRef(0);
  const busy = pending > 0;
  const [message, setMessage] = useState("");
  const documents = useRef<HTMLInputElement>(null);

  async function save(files: File[]) {
    if (!files.length) return;
    pendingRef.current++;
    setPending(pendingRef.current);
    setUpdateBlocker("life-assets:" + entryId, true);
    try {
      await importAssets(entryId, files);
      setMessage("Arquivos guardados neste dispositivo.");
    } catch {
      setMessage("Não foi possível guardar. Verifique o armazenamento e o limite de 50 MiB por arquivo.");
    } finally {
      pendingRef.current--;
      setPending(pendingRef.current);
      if (!pendingRef.current) setUpdateBlocker("life-assets:" + entryId, false);
    }
  }

  function toggle() {
    if (open && (pendingRef.current || hasUpdateBlockers())) {
      setMessage("Finalize a captura antes de fechar.");
      return;
    }
    setOpen(!open);
  }

  return (
    <div className="min-w-0 space-y-2">
      <Button variant="outline" className="min-h-11 w-full justify-between rounded-xl" onClick={toggle} aria-expanded={open}>
        <span className="flex items-center gap-2"><Plus className="size-4" /> Adicionar mídia</span>
        <ChevronDown className={open ? "size-4 rotate-180" : "size-4"} />
      </Button>
      {open && <div className="space-y-3 rounded-xl border border-border/70 bg-card p-3">
        <ComposerMedia
          compact
          localScope={entryId}
          onPersistRecording={async (file, id) => {
            await importAssets(entryId, [file], id);
            setMessage("Gravação guardada neste dispositivo.");
          }}
          attachments={[]}
          onFiles={(files) => { void save(files); }}
          onRemove={() => undefined}
          onError={setMessage}
        />
        <input ref={documents} hidden type="file" multiple disabled={busy} accept="application/pdf,text/plain"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            void save(files);
          }} />
        <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => documents.current?.click()}><FilePlus className="size-4" /> Documento</Button>
        <p className="text-xs text-muted-foreground">Finalize a gravação antes de sair. As mídias permanecem locais até a sincronização.</p>
      </div>}
      {message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}
    </div>
  );
}
