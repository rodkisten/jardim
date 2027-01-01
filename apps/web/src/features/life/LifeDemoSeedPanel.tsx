import { useRef, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { enrichLifeDemo, generateLifeDemo, type DemoProgress } from "./life-demo-seed";

export function LifeDemoSeedPanel() {
  const [count, setCount] = useState<30 | 60 | 100>(60);
  const [resume, setResume] = useState("");
  const [progress, setProgress] = useState<DemoProgress>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  async function generate() {
    const batch = resume.trim() || undefined;
    if (running.current || !window.confirm(batch ? "Retomar este lote sem substituir lembranças? Isso sincronizará o LIFE." : "Criar um lote de demonstração no seu acervo real? Isso sincronizará também as alterações pendentes do LIFE. As lembranças não serão substituídas.")) return;
    running.current = true;
    setBusy(true);
    setError("");
    setProgress(undefined);
    try { await generateLifeDemo(count, (next) => { setProgress(next); setResume(next.batch); }, batch); }
    catch (err) { setError(err instanceof Error ? err.message : "Banco remoto indisponível."); }
    finally { running.current = false; setBusy(false); }
  }
  async function enrich() {
    if (running.current || !window.confirm("Anexar seis documentos digitalizados ao lote existente e sincronizar?")) return;
    running.current = true;
    setBusy(true);
    setError("");
    setProgress(undefined);
    try { await enrichLifeDemo(resume.trim(), setProgress); }
    catch (err) { setError(err instanceof Error ? err.message : "Não foi possível enriquecer o lote."); }
    finally { running.current = false; setBusy(false); }
  }
  return <section className="space-y-3 rounded-xl border border-border p-4" data-ph-no-capture>
    <h2 className="font-medium">Acervo de demonstração</h2>
    <p className="text-sm text-muted-foreground">Gere lembranças, sementes, pessoas, capítulos, duplicatas e imagens com texto para testar OCR. Cada lote usa identificadores novos e a sincronização LIFE real.</p>
    <label className="block space-y-1 text-sm">Quantidade
      <select value={count} disabled={busy} onChange={(event) => setCount(Number(event.target.value) as 30 | 60 | 100)} className="block min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base">
        <option value={30}>30 lembranças</option><option value={60}>60 lembranças</option><option value={100}>100 lembranças</option>
      </select>
    </label>
    <label className="block space-y-1 text-sm">Retomar lote existente
      <input value={resume} disabled={busy} onChange={(event) => setResume(event.target.value)} placeholder="DEMO-00000000" className="block min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base" />
    </label>
    <Button className="min-h-11 w-full" disabled={busy || (Boolean(resume.trim()) && !/^DEMO-[a-f0-9]{8}$/.test(resume.trim()))} onClick={() => void generate()}>{busy ? "Processando…" : resume.trim() ? "Retomar e sincronizar" : "Gerar e sincronizar"}</Button>
    <Button variant="outline" className="min-h-11 w-full" disabled={busy || !/^DEMO-[a-f0-9]{8}$/.test(resume.trim())} onClick={() => void enrich()}>Enriquecer lote com 6 documentos</Button>
    {error && <p role="alert" className="text-sm">{error}</p>}
    {progress && <div role="status" className="space-y-1 text-sm">
      <p className="font-medium">{progress.batch} · {progress.message}</p>
      <p>{progress.entries} lembranças · {progress.contexts} contextos · {progress.images} imagens</p>
      <p>{progress.confirmed}/{progress.total} registros confirmados pelo servidor</p>
    </div>}
    <p className="text-xs text-muted-foreground">Textos são confirmados antes das imagens.</p>
    <p className="text-xs text-muted-foreground">Abra as imagens na galeria para reconhecer o texto e aprovar sua inclusão na busca. Atualize o índice semântico depois de sincronizar.</p>
  </section>;
}
