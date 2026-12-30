import { useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { commitLifeImport, exportLifeBackup, prepareLifeImport, type PreparedLifeImport } from "./life-backup";
import { backupFileLimit } from "./life-backup-format";

function downloadBackup(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "jardim-life-" + new Date().toISOString().slice(0, 10) + ".jlife";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function LifeBackupControl() {
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [history, setHistory] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [encrypted, setEncrypted] = useState<Blob | null>(null);
  const [prepared, setPrepared] = useState<PreparedLifeImport | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const validPassword = password.length >= 12 && password.length <= 1024;

  async function exportBackup() {
    if (!validPassword || password !== repeat || busy) return;
    setBusy(true);
    setEncrypted(null);
    setMessage("");
    try {
      setEncrypted(await exportLifeBackup(password, history));
      setMessage("Arquivo criptografado pronto. Salve-o fora do navegador.");
    } catch {
      setMessage("Não foi possível criar o backup. Verifique dependências, integridade e limite de 64 MiB.");
    } finally { setPassword(""); setRepeat(""); setBusy(false); }
  }
  async function inspectImport() {
    if (!file || !validPassword || busy) return;
    setBusy(true);
    setPrepared(null);
    setMessage("");
    try {
      setPrepared(await prepareLifeImport(file, password));
      setMessage("Arquivo autenticado. Confira a prévia antes de importar.");
    } catch {
      setMessage("Backup inválido, senha incorreta ou dependências ausentes. Nada foi importado.");
    } finally { setPassword(""); setRepeat(""); setFile(null); setBusy(false); }
  }
  async function importBackup() {
    if (!prepared || busy) return;
    setBusy(true);
    try {
      const added = await commitLifeImport(prepared);
      setPrepared(null);
      setMessage(added ? "Cópias importadas. A sincronização continua manual." : "Este arquivo já foi importado neste dispositivo.");
    } catch { setMessage("Importação não concluída. Nenhuma alteração parcial foi gravada."); }
    finally { setBusy(false); }
  }
  return (
    <section className="space-y-3 rounded-md border p-3" data-ph-no-capture>
      <h3 className="text-sm font-semibold">Backup privado</h3>
      <p className="text-xs text-muted-foreground">Arquivo local criptografado, com mídias disponíveis neste dispositivo. Até 64 MiB. Não inclui credenciais, fila cloud, tombstones nem mídias ainda não recuperadas. Não há recuperação da senha.</p>
      <label className="block space-y-1 text-sm">
        <span>Senha do arquivo (mínimo 12 caracteres)</span>
        <input className="w-full rounded-md border bg-background p-2 text-base" type="password" autoComplete="new-password" data-ph-no-capture value={password} disabled={busy} onChange={(event) => setPassword(event.target.value)} />
      </label>
      <label className="block space-y-1 text-sm">
        <span>Repetir senha para exportar</span>
        <input className="w-full rounded-md border bg-background p-2 text-base" type="password" autoComplete="new-password" data-ph-no-capture value={repeat} disabled={busy} onChange={(event) => setRepeat(event.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={history} disabled={busy} onChange={(event) => setHistory(event.target.checked)} />
        Incluir versões locais, inclusive dados removidos
      </label>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy || !validPassword || password !== repeat} onClick={() => void exportBackup()}>Preparar backup</Button>
        {encrypted && <Button variant="outline" onClick={() => downloadBackup(encrypted)}>Salvar .jlife</Button>}
        {encrypted && <Button variant="outline" onClick={() => setEncrypted(null)}>Limpar arquivo preparado</Button>}
      </div>
      <div className="space-y-2 border-t pt-3">
        <label className="block space-y-1 text-sm">
          <span>Importar arquivo .jlife</span>
          <input className="block w-full text-sm" type="file" accept=".jlife,application/octet-stream" disabled={busy} onChange={(event) => {
            const selected = event.target.files?.[0] ?? null;
            event.target.value = "";
            setPrepared(null);
            setMessage(selected && selected.size > backupFileLimit ? "Arquivo excede o limite." : "");
            setFile(selected && selected.size <= backupFileLimit ? selected : null);
          }} />
        </label>
        {file && <p className="text-xs text-muted-foreground">Arquivo selecionado · {Math.ceil(file.size / 1024)} KiB</p>}
        <Button variant="outline" disabled={busy || !file || !validPassword} onClick={() => void inspectImport()}>Descriptografar e revisar</Button>
        {prepared && <div className="space-y-2 rounded-md border p-2">
          <p className="text-sm">{prepared.entries.length} lembranças · {prepared.contexts.length} contextos · {prepared.assets.length} mídias · {prepared.versions.length} versões</p>
          <p className="text-xs text-muted-foreground">Novos IDs e vínculos remapeados. Registros existentes não serão alterados. O mesmo arquivo não será importado duas vezes neste dispositivo.</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => void importBackup()}>Importar como cópias</Button>
            <Button variant="outline" disabled={busy} onClick={() => setPrepared(null)}>Descartar prévia</Button>
          </div>
        </div>}
      </div>
      <p role="status" className="text-sm">{busy ? "Processando localmente…" : message}</p>
    </section>
  );
}
