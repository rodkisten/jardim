import { useEffect, useRef, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { approveLifeOcr, pendingOcr, recognizeLifeOcr, type OcrSource } from "./life-ocr";

type Draft = { source: OcrSource; text: string; status: string };
const pageSize = 8;

export function LifeBulkOcr() {
  const [batch, setBatch] = useState("");
  const [filename, setFilename] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: 0, remaining: 0 });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const approving = useRef(false);
  const skipped = useRef(new Set<string>());
  useEffect(() => () => controller.current?.abort(), []);

  function update(id: string, patch: Partial<Draft>) {
    setDrafts((rows) => rows.map((row) => row.source.id === id ? { ...row, ...patch } : row));
  }

  async function run() {
    if (controller.current || approving.current || drafts.some((row) => row.status === "Revisar")) return;
    if (!navigator.locks) { setMessage("Fila indisponível neste navegador."); return; }
    const task = new AbortController();
    controller.current = task;
    setBusy(true);
    setDrafts([]);
    setProgress({ done: 0, total: 0, remaining: 0 });
    setMessage("Consultando imagens locais…");
    try {
      await navigator.locks.request("jardim-life-bulk-ocr", { ifAvailable: true }, async (lock) => {
        if (!lock) throw new Error("Já existe uma fila OCR ativa.");
        const sources = (await pendingOcr(batch.trim(), skipped.current))
          .filter((source) => source.name.toLowerCase().includes(filename.trim().toLowerCase()));
        const queue = sources.slice(0, pageSize);
        setProgress({ done: 0, total: queue.length, remaining: sources.length - queue.length });
        let done = 0;
        for (const source of queue) {
          if (task.signal.aborted) break;
          setMessage("Lendo " + source.name);
          let row: Draft;
          try {
            const text = (await recognizeLifeOcr(source, task.signal)).slice(0, 16000);
            if (task.signal.aborted) break;
            row = { source, text, status: text ? "Revisar" : "Sem texto" };
          } catch {
            if (task.signal.aborted) break;
            row = { source, text: "", status: "Falhou; tente novamente" };
          }
          skipped.current.add(source.id);
          setDrafts((rows) => [...rows, row]);
          setProgress({ done: ++done, total: queue.length, remaining: sources.length - queue.length });
        }
        setMessage(task.signal.aborted ? "Fila cancelada. Revise os resultados disponíveis." :
          queue.length ? "Leitura concluída. Revise e aprove os textos." : "Nenhuma imagem pendente neste filtro.");
      });
    } catch { setMessage("Fila indisponível. Tente novamente."); }
    finally { controller.current = null; setBusy(false); }
  }

  async function approve(row: Draft) {
    if (approving.current || controller.current) return;
    approving.current = true;
    setBusy(true);
    try {
      const added = await approveLifeOcr(row.source, row.text);
      update(row.source.id, { status: added ? "Aprovado" : "Já aprovado" });
      setMessage("Texto incluído na fila LIFE. Sincronize para confirmar no banco.");
    } catch { setMessage("Não salvo: imagem alterada, conflito ou limite da lembrança. Revise e tente novamente."); }
    finally { approving.current = false; setBusy(false); }
  }

  const review = drafts.some((row) => row.status === "Revisar");
  return <section className="space-y-3 rounded-xl border border-border p-4" data-ph-no-capture>
    <h2 className="font-medium">OCR em massa local</h2>
    <p className="text-sm text-muted-foreground">Até oito imagens por rodada, uma de cada vez. Textos aprovados entram na busca por palavras e significado. Nada é salvo sem revisão. Rascunhos ficam em memória enquanto este painel estiver aberto.</p>
    <label className="block space-y-1 text-sm">Lote OCR (opcional)
      <input className="block min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base" value={batch} disabled={busy || review} placeholder="DEMO-00000000" onChange={(event) => setBatch(event.target.value)} />
    </label>
    <label className="block space-y-1 text-sm">Nome do arquivo (opcional)
      <input className="block min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base" value={filename} disabled={busy || review} onChange={(event) => setFilename(event.target.value)} />
    </label>
    <div className="flex flex-wrap gap-2">
      <Button disabled={busy || review || (!!batch.trim() && !/^DEMO-[a-f0-9]{8}$/.test(batch.trim()))} onClick={() => void run()}>Processar próximas imagens</Button>
      {busy && <Button variant="outline" disabled={!controller.current} onClick={() => controller.current?.abort()}>Cancelar OCR</Button>}
      {!busy && !review && <Button variant="ghost" onClick={() => { skipped.current.clear(); setMessage("Imagens não aprovadas podem ser processadas novamente."); }}>Repetir não aprovadas</Button>}
    </div>
    <progress className="h-2 w-full accent-primary" aria-label="Progresso OCR" value={progress.done} max={progress.total || 1} />
    <p className="text-xs text-muted-foreground">{progress.done}/{progress.total} imagens lidas · {progress.remaining} além desta rodada</p>
    {message && <p role="status" className="text-sm">{message}</p>}
    {drafts.map((row) => <article key={row.source.id} className="space-y-2 rounded-lg border border-border p-3">
      <p className="break-all text-sm font-medium">{row.source.name}</p>
      <p className="text-xs text-muted-foreground">{row.status}</p>
      {row.status === "Revisar" && <>
        <textarea aria-label={"Texto OCR " + row.source.name} className="min-h-24 w-full rounded border border-border bg-background p-2 text-base" value={row.text} disabled={busy} maxLength={16000} onChange={(event) => update(row.source.id, { text: event.target.value })} />
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || !row.text.trim()} onClick={() => void approve(row)}>Aprovar texto</Button>
          <Button variant="outline" disabled={busy} onClick={() => update(row.source.id, { status: "Ignorado", text: "" })}>Ignorar</Button>
        </div>
      </>}
    </article>)}
  </section>;
}
