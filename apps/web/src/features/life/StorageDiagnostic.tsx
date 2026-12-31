import { useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { diagnoseStorage } from "./storage-diagnostic";

export function StorageDiagnostic() {
  const [result, setResult] = useState<Awaited<ReturnType<typeof diagnoseStorage>>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function run() {
    if (busy) return;
    setBusy(true);
    setError(false);
    try { setResult(await diagnoseStorage()); }
    catch { setError(true); }
    finally { setBusy(false); }
  }
  return (
    <section className="space-y-3 rounded-xl border border-border/70 bg-card p-3" data-ph-no-capture>
      <h2 className="font-medium">Armazenamento do dispositivo</h2>
      <p className="text-xs text-muted-foreground">Verifica apenas a leitura dos bancos locais. Não envia conteúdo, não apaga arquivos e não altera a nuvem.</p>
      <Button variant="outline" className="min-h-11" disabled={busy} onClick={() => void run()}>{busy ? "Verificando…" : "Verificar armazenamento"}</Button>
      {error && <p role="alert" className="text-sm">Diagnóstico indisponível.</p>}
      {result && <div aria-live="polite" className="space-y-2">
        <dl className="space-y-2 text-sm">{result.checks.map((check) => <div key={check.label} className="flex justify-between gap-2">
          <dt>{check.label}</dt><dd className={check.code === "OK" ? "text-muted-foreground" : "text-destructive"}>{check.code === "OK" ? "Leitura OK" : check.code}</dd>
        </div>)}</dl>
        {result.usageMiB !== undefined && result.quotaMiB !== undefined && <p className="text-xs text-muted-foreground">Estimativa do navegador: {result.usageMiB} de {result.quotaMiB} MiB.</p>}
        <p className="text-xs text-muted-foreground">DISK_OPEN: abertura em disco; QUOTA: limite; BLOCKED: estado/versão; TIMEOUT: sem resposta. Leitura OK não certifica a integridade dos arquivos ou a presença do marcador.</p>
        {result.checks.some((check) => check.code !== "OK") && <p className="text-sm">Não limpe os dados do site. Tente novamente após fechar outras abas, sem excluir o armazenamento.</p>}
      </div>}
    </section>
  );
}
