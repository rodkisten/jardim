import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@rodkisten/girassol/react";
import {
  memoryPersistence,
  verifyMemoryPersistence,
  type PersistenceState,
} from "./life-persistence-report";

const labels: Record<PersistenceState, string> = {
  local: "Somente neste dispositivo",
  pending: "Sincronização pendente",
  conflict: "Conflito",
  divergent: "Recuperação pendente",
  "remote-only": "Somente na nuvem",
  confirmed: "Confirmado",
  absent: "Indisponível",
};

type Proof = Awaited<ReturnType<typeof verifyMemoryPersistence>>;

export function MemoryPersistencePanel({ entryId }: { entryId: string }) {
  const cached = useLiveQuery(
    () => memoryPersistence(entryId).catch(() => null),
    [entryId],
  );
  const [proof, setProof] = useState<Proof>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function verify() {
    if (controller.current) return;
    const task = new AbortController();
    controller.current = task;
    setBusy(true);
    setProof(undefined);
    setMessage("");
    setProgress({ done: 0, total: 0 });
    try {
      setProof(await verifyMemoryPersistence(entryId, task.signal, (done, total) => setProgress({ done, total })));
    } catch {
      setMessage(task.signal.aborted ? "Verificação cancelada." : "Não foi possível confirmar a leitura atual. Sincronize e tente novamente.");
    } finally {
      controller.current = null;
      setBusy(false);
    }
  }
  const current = proof && cached?.signature === proof.signature ? proof : undefined;
  const report = current ?? cached;
  const confirmedMedia = current?.media.filter((item) => item.integrity === "verified").length ?? 0;
  const textConfirmed = current?.entry.state === "confirmed";
  const entryLabel = report?.entry.state === "confirmed"
    ? current ? "Texto confirmado no PostgreSQL" : "Texto confirmado na última leitura"
    : report ? labels[report.entry.state] : "Consultando estado…";

  return <section className="space-y-3 rounded-xl border border-border bg-card p-3" data-ph-no-capture>
    <h2 className="text-sm font-medium">Persistência da lembrança</h2>
    {cached === null && <p role="alert" className="text-sm">Estado local indisponível.</p>}
    {report && <dl className="space-y-2 text-sm">
      <div className="flex flex-wrap justify-between gap-1">
        <dt className="text-muted-foreground">Lembrança e texto</dt>
        <dd>{entryLabel}{report.entry.revision && " · rev. " + report.entry.revision}</dd>
      </div>
      <div className="flex flex-wrap justify-between gap-1">
        <dt className="text-muted-foreground">OCR incluído no texto</dt>
        <dd>{report.ocr === 0 ? "Nenhum trecho" : report.ocr + " trecho(s) · " + (textConfirmed ? "PostgreSQL confirmado" : labels[report.entry.state] + (!current && report.entry.state === "confirmed" ? " na última leitura" : ""))}</dd>
      </div>
      <div className="flex flex-wrap justify-between gap-1">
        <dt className="text-muted-foreground">Mídias</dt>
        <dd>{current ? confirmedMedia + "/" + report.media.length + " verificadas no R2" : report.media.filter((item) => item.state === "confirmed").length + "/" + report.media.length + " metadados confirmados"}</dd>
      </div>
    </dl>}
    {report && report.media.length > 0 && <details className="rounded-lg border border-border p-2">
      <summary className="cursor-pointer text-sm">Estado de cada mídia</summary>
      <ul className="mt-2 space-y-2 text-xs">
        {report.media.map((item) => <li key={item.id} className="break-words">
          <p className="font-medium">{item.name}</p>
          <p className="text-muted-foreground">{labels[item.state]}{item.revision && " · rev. " + item.revision}{item.integrity === "verified" ? " · SHA-256 R2 verificado" :
            item.integrity === "failed" ? " · Falha na verificação R2" :
            item.integrity === "unavailable" ? " · Hash histórico indisponível" : " · R2 não verificado nesta leitura"}</p>
        </li>)}
      </ul>
    </details>}
    {current && <p role="status" className="text-xs text-muted-foreground">Leitura autenticada em {new Date(current.checkedAt).toLocaleTimeString("pt-BR")}. Não garante mudanças posteriores.</p>}
    {proof && !current && <p role="status" className="text-xs text-muted-foreground">O estado mudou após a verificação. Confirme novamente.</p>}
    {busy && <div className="space-y-1">
      <progress aria-label="Progresso da verificação de mídias" className="h-2 w-full accent-primary" max={progress.total || 1} value={progress.done} />
      <p role="status" className="text-xs">Verificando nuvem… {progress.done}/{progress.total} mídias.</p>
    </div>}
    {message && <p role="status" className="text-xs">{message}</p>}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" className="min-h-11" disabled={busy || !cached} onClick={() => void verify()}>Confirmar persistência na nuvem</Button>
      {busy && <Button variant="ghost" onClick={() => controller.current?.abort()}>Cancelar verificação</Button>}
    </div>
    <p className="text-xs text-muted-foreground">Consulta PostgreSQL e verifica os hashes dos arquivos R2, um de cada vez. Não envia nem recupera arquivos. A verificação pode ser interrompida após a leitura em curso.</p>
  </section>;
}
