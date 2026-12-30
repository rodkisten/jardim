import { useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { auditLifeLocal, auditLifeRemote } from "./life-audit";
import { applyLifeRetention, previewLifeRetention, type LifeRetentionPreview } from "./life-maintenance";

type Audit = Awaited<ReturnType<typeof auditLifeLocal>>;
type MediaAudit = { checked: number; failures: number; legacy: number };
function AuditMetrics({ audit }: { audit: Audit }) {
  const groups = [
    { name: "Neste dispositivo", values: [["Lembranças", audit.entries], ["Contextos", audit.contexts], ["Mídias", audit.assets], ["Versões", audit.versions], ["Mutações arquivadas", audit.archived]] },
    { name: "Fila e recuperação", values: [["Intenções", audit.intents], ["Fila pendente", audit.pending], ["Conflitos ou pausas", audit.conflicts], ["Resoluções interrompidas", audit.resolutions], ["Intenções incompatíveis", audit.intentMismatch]] },
    { name: "Cache remoto e consistência", values: [["Registros em cache", audit.remote], ["Baselines", audit.baselines], ["Ausentes no dispositivo", audit.missingLocal], ["Versões divergentes", audit.divergence], ["Tombstones com cópia local", audit.tombstoneLocal], ["Baselines divergentes", audit.baselineDrift], ["Locais sem cache ou intenção", audit.untracked], ["Inválidos no cache", audit.invalidRemote], ["Inválidos localmente", audit.invalidLocal], ["Dependências ausentes", audit.missingLinks]] },
    { name: "Integridade local", values: [["Metadados ou arquivos incompatíveis", audit.damaged], ["Mídias sem hash histórico", audit.legacy], ["Verificações de hash tentadas", audit.checked], ["Falhas na amostra", audit.hashFailures]] },
  ];
  return (
    <div className="space-y-3">
      {groups.map((group) => <div key={group.name} className="space-y-1 rounded-md border p-2">
        <h4 className="text-xs font-semibold">{group.name}</h4>
        <dl className="space-y-1 text-sm">{group.values.map(([label, value]) => <div key={label} className="flex justify-between gap-2"><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>)}</dl>
      </div>)}
    </div>
  );
}
export function LifeMaintenanceControl() {
  const [days, setDays] = useState(90);
  const [includeArchive, setIncludeArchive] = useState(false);
  const [preview, setPreview] = useState<LifeRetentionPreview | null>(null);
  const [audit, setAudit] = useState<Audit | null>(null);
  const [remote, setRemote] = useState<MediaAudit | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try { await action(); }
    catch { setMessage("Operação não concluída. Revise e tente novamente."); }
    finally { setBusy(false); }
  }
  return (
    <section className="space-y-3 rounded-md border p-3" data-ph-no-capture>
      <h3 className="text-sm font-semibold">Retenção de histórico local</h3>
      <p className="text-xs text-muted-foreground">Limpeza manual de versões neste dispositivo. Não apaga arquivos na nuvem, backups externos, dados atuais, tombstones nem filas ativas. Operações pendentes são protegidas na limpeza em lote.</p>
      <label className="block space-y-1 text-sm">
        <span>Histórico anterior a</span>
        <select className="w-full rounded-md border bg-background p-2 text-base" disabled={busy} value={days} onChange={(event) => {
          setDays(Number(event.target.value)); setPreview(null);
        }}>
          {[30, 90, 180, 365].map((value) => <option key={value} value={value}>{value} dias</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={includeArchive} disabled={busy} onChange={(event) => setIncludeArchive(event.target.checked)} />
        Incluir mutações de conflitos já arquivadas
      </label>
      <Button variant="outline" disabled={busy} onClick={() => void run(async () => setPreview(await previewLifeRetention(days)))}>Revisar limpeza</Button>
      {preview && <div className="space-y-2 rounded-md border p-2">
        <p className="text-sm">{preview.versionIds.length} versões · {includeArchive ? preview.archiveKeys.length : 0} mutações arquivadas · {preview.protectedCount} protegidas</p>
        <p className="text-xs text-muted-foreground">Mídias referenciadas: {(preview.mediaBytes / 1048576).toFixed(1)} MiB. Não é uma estimativa de espaço físico liberado.</p>
        <Button variant="outline" disabled={busy || (!preview.versionIds.length && (!includeArchive || !preview.archiveKeys.length))} onClick={() => {
          if (!window.confirm("Apagar definitivamente o histórico local selecionado?")) return;
          void run(async () => {
            const result = await applyLifeRetention(preview, includeArchive);
            setPreview(null);
            setMessage(result.versions + " versões e " + result.archived + " mutações removidas." + (result.archiveIncomplete ? " Limpeza do arquivo de conflitos incompleta; revise novamente." : ""));
          });
        }}>Apagar histórico revisado</Button>
      </div>}
      <div className="space-y-2 border-t pt-3">
        <h3 className="text-sm font-semibold">Diagnóstico de consistência</h3>
        <p className="text-xs text-muted-foreground">Contagens locais e do cache. A consulta remota exige conexão autenticada, atualiza somente o cache e verifica até cinco mídias com checksum, sem upload ou exclusão. Não é auditoria direta do banco ou bucket.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void run(async () => {
            setRemote(null); setAudit(await auditLifeLocal());
            setMessage("Diagnóstico local concluído; cache pode estar desatualizado.");
          })}>Diagnosticar localmente</Button>
          <Button variant="outline" disabled={busy} onClick={() => void run(async () => {
            setRemote(null);
            const result = await auditLifeRemote();
            if (result.state === "read") {
              setAudit(result.local); setRemote(result.media);
              setMessage("Leitura remota concluída; amostra de mídias, não varredura integral.");
            } else {
              setAudit(await auditLifeLocal());
              setMessage(result.state === "partial" ? "Leitura remota incompleta; cache parcial." : "Banco remoto indisponível; somente cache.");
            }
          })}>Consultar nuvem e mídia</Button>
        </div>
        {audit && <AuditMetrics audit={audit} />}
        {remote && <p className="text-sm">Mídias remotas: {remote.checked} verificações tentadas · {remote.failures} falhas · {remote.legacy} legadas sem hash completo.</p>}
      </div>
      <p role="status" className="text-sm">{busy ? "Processando…" : message}</p>
    </section>
  );
}
