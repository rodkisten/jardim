import { exportDraft,importDraft,restoreDraft } from '../utils/vault-draft';
import { loadComposer,type ComposerSnapshot } from '../utils/composer-store';
import { HistoryPreview } from '../components/HistoryPreview';
import { inventory } from '../utils/vault-inventory';
import { useState } from 'react';
import { Button, Card, CardContent, Input } from '@rodkisten/girassol/react';
import { ShieldCheck, Download, Upload } from 'lucide-react';
import { db } from '../utils/db';
import { exportMedia, importMedia, restoreMedia, type VaultPreview } from '../utils/vault-media';
export function Vault() {
  const [password, setPassword] = useState(''),
    [confirmation, setConfirmation] = useState(''),
    [file, setFile] = useState<File>(),
    [preview, setPreview] = useState<VaultPreview>(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState(''),
    [progress, setProgress] = useState(0),
    [audit, setAudit] = useState<ReturnType<typeof inventory>>();
  const [draftFile,setDraftFile]=useState<File>();
  const [draftPreview,setDraftPreview]=useState<ComposerSnapshot>();
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setProgress(0);
    setError('');
    setMessage('');
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Operação indisponível');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4">
      <h1 className="flex items-center gap-2 text-2xl font-semibold">
        <ShieldCheck className="text-primary" /> Cofre
      </h1>
      <p className="text-sm text-muted-foreground">
        Backup criptografado das memórias disponíveis neste dispositivo. Inclui anexos locais.
        Inclui cápsulas, imagens originais disponíveis e snapshots de revisões locais. Rascunhos possuem um arquivo criptografado separado.
      </p>
      <Card>
        <CardContent className="space-y-3">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                setAudit(await db.transaction('r',db.memories,db.attachments,db.capsules,db.versions,async()=>inventory([...(await db.memories.toArray()),...(await db.capsules.toArray()).flatMap(c=>c.payload.memories),...(await db.versions.toArray()).map(v=>v.memory)],await db.attachments.toArray())));
              })
            }
          >
            Verificar cobertura local
          </Button>
          {audit && (
            <p className="text-sm">
              {audit.memories} memórias · {audit.attachments} anexos · {audit.missing.length} mídias
              ausentes · {Math.round(audit.bytes / 1024)} KiB
            </p>
          )}
          <label className="block text-sm">
            Senha do backup
            <Input
              type="password"
              autoComplete="new-password"
              value={password}
              disabled={busy}
              onChange={(e) => {
                setPassword(e.target.value);
                setPreview(undefined);
              }}
            />
          </label>
          <label className="block text-sm">
            Confirme para exportar
            <Input
              type="password"
              autoComplete="new-password"
              value={confirmation}
              disabled={busy}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </label>
          <Button
            disabled={busy || password.length < 12 || password !== confirmation}
            onClick={() =>
              void run(async () => {
                const blob = await exportMedia(db, password, setProgress);
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'jardim-' + new Date().toISOString().slice(0, 10) + '.jardim';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 30000);
                setMessage('Backup preparado: ' + Math.round(blob.size / 1024) + ' KiB.');
                setPassword('');
                setConfirmation('');
              })
            }
          >
            <Download className="size-4" /> Exportar criptografado
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-3">
          <h2 className="font-semibold">Restaurar</h2>
          <input
            type="file"
            accept=".jardim"
            disabled={busy}
            onChange={(e) => {
              setFile(e.target.files?.[0]);
              setPreview(undefined);
            }}
          />
          <Button
            variant="outline"
            disabled={busy || !file || password.length < 12}
            onClick={() =>
              void run(async () => {
                if (file) setPreview(await importMedia(file, password, setProgress));
              })
            }
          >
            <Upload className="size-4" /> Verificar arquivo
          </Button>
          {preview && (
            <div className="space-y-2">
              <HistoryPreview history={preview.history ?? []} />
              <p>
                {preview.backup.memories.length} memórias · {preview.attachments.length} anexos ·{' '}
                {preview.capsules?.length ?? 0} cápsulas ·{' '}
                {new Date(preview.backup.exportedAt).toLocaleString()}
              </p>
              {inventory(
                [
                  ...preview.backup.memories,
                  ...(preview.capsules ?? []).flatMap((c) => c.payload.memories),
                ],
                preview.attachments,
              ).missing.length > 0 && (
                <p role="alert" className="text-sm text-muted-foreground">
                  Atenção: {inventory(preview.backup.memories, preview.attachments).missing.length}{' '}
                  mídias referenciadas não estão no arquivo.
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Memórias existentes não serão sobrescritas. Novas memórias entram na fila de
                sincronização.
              </p>
              <Button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const result = await restoreMedia(db, preview);
                    setMessage(
                      result.added +
                        ' restauradas, ' +
                        result.skipped +
                        ' ignoradas, ' +
                        result.mediaAdded +
                        ' anexos restaurados, ' +
                        result.capsulesAdded +
                        ' cápsulas.',
                    );
                    setPreview(undefined);
                    setPassword('');
                    setConfirmation('');
                    setFile(undefined);
                  })
                }
              >
                Confirmar restauração
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      <Card><CardContent className="space-y-3">
        <h2 className="font-semibold">Rascunhos protegidos</h2>
        <p className="text-sm text-muted-foreground">Exporta o último rascunho salvo, incluindo notas e anexos. Usa a senha acima.</p>
        <Button disabled={busy||password.length<12||password!==confirmation} onClick={()=>void run(async()=>{
          const blob=await exportDraft(await loadComposer(),password);
          const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='rascunho.jardimdraft';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
          setMessage('Rascunho criptografado preparado.');
        })}>Exportar rascunho</Button>
        <input type="file" accept=".jardimdraft" disabled={busy} onChange={e=>{setDraftFile(e.target.files?.[0]);setDraftPreview(undefined);}}/>
        <Button variant="outline" disabled={busy||!draftFile||password.length<12} onClick={()=>void run(async()=>{if(draftFile)setDraftPreview(await importDraft(draftFile,password));})}>Verificar rascunho</Button>
        {draftPreview&&<div className="space-y-2"><p>{draftPreview.notes?.length??0} notas · {draftPreview.attachments.length} anexos</p><Button disabled={busy} onClick={()=>void run(async()=>{await restoreDraft(draftPreview);setDraftPreview(undefined);setDraftFile(undefined);setMessage('Rascunho restaurado. Abra o diário.');})}>Restaurar se editor vazio</Button></div>}
      </CardContent></Card>
      {busy && <progress className="w-full" max={100} value={progress} />}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <p className="text-xs text-muted-foreground">
        A senha não é armazenada. Sem ela não há recuperação do arquivo. A criptografia protege o
        arquivo exportado, não o banco local.
      </p>
    </section>
  );
}
