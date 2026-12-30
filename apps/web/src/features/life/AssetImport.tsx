import { useState } from "react";
import { ComposerMedia } from "../media/components/ComposerMedia";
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
    <div className="space-y-3 rounded-2xl border border-border/70 bg-card p-3">
      <p className="text-sm font-medium">Adicionar à lembrança</p>
      <p className="text-xs text-muted-foreground">Fotos, vídeos e voz ficam neste dispositivo até você sincronizar. Finalize a gravação antes de sair.</p>
      <ComposerMedia
        localScope={entryId}
        onPersistRecording={async (file, id) => {
          await importAssets(entryId, [file], id);
          setMessage("Gravação guardada neste dispositivo.");
        }}
        attachments={[]}
        onFiles={(files) => {
          if (files.length) void save(files);
        }}
        onRemove={() => undefined}
        onError={setMessage}
      />
      <label className="block space-y-2 text-sm">
        Adicionar documentos
        <input
          type="file"
          multiple
          disabled={busy}
          accept="application/pdf,text/plain"
          className="block min-h-11 w-full min-w-0 text-base file:mr-2 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-foreground"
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
