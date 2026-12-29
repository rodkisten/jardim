import { useState } from "react";
import { importAssets } from "./asset-storage";

export function AssetImport({ entryId }: { entryId: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save(files: File[]) {
    setBusy(true);
    try {
      await importAssets(entryId, files);
      setMessage("Arquivos guardados neste dispositivo.");
    } catch {
      setMessage("Não foi possível guardar. Limite de 50 MiB por arquivo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <label className="block space-y-2 text-sm">
        Adicionar fotos, vídeos, áudios ou documentos
        <input
          type="file"
          multiple
          disabled={busy}
          accept="image/*,video/*,audio/*,application/pdf,text/plain"
          className="block w-full min-w-0 text-base"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            if (files.length) void save(files);
          }}
        />
      </label>
      <p role="status" className="text-xs text-muted-foreground">
        {message}
      </p>
    </div>
  );
}
