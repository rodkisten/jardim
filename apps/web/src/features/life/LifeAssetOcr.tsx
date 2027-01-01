import { useRef, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import type { LifeAsset } from "./asset-domain";
import { lifeDB, saveEntry, type LifeEntry } from "./store";

export function LifeAssetOcr({ asset }: { asset: LifeAsset }) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const expected = useRef<LifeEntry | undefined>(undefined);
  const running = useRef(false);
  async function recognize() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setText("");
    setSaved(false);
    setMessage("");
    try {
      expected.current = await lifeDB().entries.get(asset.entryId);
      if (!expected.current) throw new Error("Lembrança indisponível.");
      const { recognizeImage } = await import("../../utils/image-ocr-engine");
      const result = await recognizeImage(asset.blob);
      setText(result);
      if (!result) setMessage("Nenhum texto encontrado.");
    } catch { setMessage("Não foi possível reconhecer o texto localmente."); }
    finally { running.current = false; setBusy(false); }
  }
  async function save() {
    const entry = expected.current;
    if (running.current || !entry || !text.trim() || saved) return;
    running.current = true;
    setBusy(true);
    try {
      const current = await lifeDB().assets.get(asset.id);
      if (!current || current.sha256 !== asset.sha256 || current.entryId !== entry.id) throw new Error("Imagem alterada.");
      const excerpt = "Texto reconhecido · " + asset.name + "\n" + text.trim();
      const narrative = [entry.narrative, excerpt].filter(Boolean).join("\n\n");
      if (narrative.length > 20000) throw new Error("Texto excede o limite da lembrança.");
      const document = entry.document ? { ...entry.document, content: [...(entry.document.content ?? []), ...excerpt.split("\n").filter(Boolean).map((line) => ({ type: "paragraph", content: [{ type: "text", text: line }] }))] } : entry.document;
      await saveEntry({ ...entry, narrative, document, updatedAt: Date.now() }, entry);
      setSaved(true);
      setMessage("Texto incluído na lembrança e na fila LIFE. Sincronize e atualize a busca semântica.");
    } catch { setMessage("Não salvo. Revise o tamanho do texto, a imagem ou alterações concorrentes; reabra e tente novamente."); }
    finally { running.current = false; setBusy(false); }
  }
  return <details className="rounded-lg border border-border p-2" data-ph-no-capture>
    <summary className="cursor-pointer py-1 text-sm font-medium">Reconhecer texto (OCR local)</summary>
    <div className="max-h-[35dvh] space-y-2 overflow-y-auto p-1">
      <Button variant="outline" disabled={busy || saved} onClick={() => void recognize()}>{busy ? "Processando…" : "Ler imagem"}</Button>
      {text && <label className="block text-sm">Revise o texto antes de salvar
        <textarea className="mt-1 min-h-20 w-full rounded border border-border bg-background p-2 text-base" value={text} disabled={busy || saved} onChange={(event) => setText(event.target.value)} />
      </label>}
      {text && <Button disabled={busy || saved || !text.trim()} onClick={() => void save()}>Salvar texto na lembrança</Button>}
      {message && <p role="status" className="text-xs">{message}</p>}
    </div>
  </details>;
}
