import { useState } from 'react';
import { useAutoSyncConsent, setAutoSyncEnabled } from '../utils/cloud-sync-auto';
import { captureLocalChanges } from '../utils/cloud-sync-capture';
import { hydrateCloudRecords } from '../utils/cloud-sync-hydration';
import { CloudConflictReview } from './CloudConflictReview';
import { Cloud, RefreshCw } from 'lucide-react';
import { Button, Card, CardContent } from '@rodkisten/girassol/react';
import { useCloudSync, stageLocalRecords } from '../utils/cloud-sync-orchestrator';
export function CloudSyncCenter() {
  const [consent,setConsent] = useState(false);
  const automatic = useAutoSyncConsent();
  const [staging,setStaging] = useState(false);
  const [message,setMessage] = useState('');
  const {status,pending,conflicts,sync} = useCloudSync(true);
  const busy = staging || sync.isPending;
  async function stage(collection: 'astro_profiles' | 'oracle_prompts') {
    if (!consent || busy) return;
    setStaging(true);
    try { const count = await stageLocalRecords(collection); setMessage(count + ' registros preparados neste dispositivo.'); }
    catch { setMessage('Não foi possível preparar todos os registros. Consulte a fila.'); }
    finally { setStaging(false); }
  }
  async function capture() {
    if (!consent || busy) return;
    setStaging(true);
    try { setMessage(await captureLocalChanges() + ' alterações preparadas.'); }
    catch { setMessage('Não foi possível preparar alterações.'); }
    finally { setStaging(false); }
  }
  async function restore() {
    if (!consent || busy) return;
    setStaging(true);
    try { const r = await hydrateCloudRecords(); setMessage(r.imported + ' importados; ' + r.updated + ' atualizados; ' + r.divergent + ' divergentes; ' + r.skipped + ' preservados; ' + r.invalid + ' inválidos.' ); }
    catch { setMessage('Restauração interrompida. Registros existentes foram preservados.'); }
    finally { setStaging(false); }
  }
  return <Card><CardContent className="space-y-4">
    <div className="flex items-center gap-3"><Cloud className="size-6 text-primary" /><div className="flex-1"><h2 className="font-semibold">Jardim Cloud</h2><p className="text-sm text-muted-foreground">{status.isPending ? 'Verificando conexão…' : status.data?.ready ? 'Banco conectado' : 'Banco indisponível'}</p></div><Button type="button" variant="outline" disabled={status.isFetching || busy} onClick={() => void status.refetch()} aria-label="Verificar conexão"><RefreshCw className="size-4" /></Button></div>
    <div className="grid grid-cols-2 gap-2"><div className="rounded-lg border border-border p-3"><p className="text-xs text-muted-foreground">Pendências</p><p className="text-xl font-semibold tabular-nums">{pending ?? '…'}</p></div><div className="rounded-lg border border-border p-3"><p className="text-xs text-muted-foreground">Conflitos</p><p className="text-xl font-semibold tabular-nums">{conflicts ?? '…'}</p></div></div>
    <p className="text-sm text-muted-foreground">Modo experimental: prepara cópias dos perfis Astro e prompts dos oráculos. O envio armazena esses dados no Neon. Registros recebidos ficam em cache separado. A restauração manual importa registros ausentes e aplica atualizações quando a versão local coincide com a última versão sincronizada.</p>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)} />Autorizo preparar, enviar e reconciliar os dados selecionados, incluindo dados de nascimento e instruções pessoais.</label>
    <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={!consent || busy} onClick={() => void stage('astro_profiles')}>Preparar Astro</Button><Button type="button" variant="outline" disabled={!consent || busy} onClick={() => void stage('oracle_prompts')}>Preparar prompts</Button></div>
    <Button type="button" disabled={!consent || busy || !status.data?.ready} onClick={() => { setMessage(''); sync.mutate(); }}>{sync.isPending ? 'Sincronizando…' : 'Sincronizar fila'}</Button>
    <p role="status" className="text-sm text-muted-foreground">{message || (sync.isError ? 'Sincronização interrompida. A fila permanece neste dispositivo.' : sync.data ? (sync.data.unavailable ? 'Bloqueio entre abas indisponível; envio não realizado.' : sync.data.sent + ' enviados; ' + sync.data.conflicts + ' novos conflitos. ' + (sync.data.complete ? 'Leitura concluída.' : 'Leitura parcial.')) : '')}</p>
    <Button type="button" variant="outline" disabled={!consent || busy} onClick={() => void restore()}>Reconciliar dados locais</Button>
    <Button type="button" variant="outline" disabled={!consent || busy} onClick={() => void capture()}>Preparar alterações locais</Button>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={automatic} disabled={!automatic && (!consent || busy)} onChange={event => { try { setAutoSyncEnabled(event.target.checked); } catch { setMessage('Não foi possível salvar a autorização.'); } }} />Autorizo sincronização automática bidirecional dos perfis Astro e prompts: enviar alterações reconhecidas, baixar registros e aplicar atualizações remotas seguras aos dados locais enquanto o Jardim estiver aberto. A autorização anterior precisa ser renovada. Desative a qualquer momento; pedidos já enviados podem terminar.</label>
    <CloudConflictReview disabled={busy || !consent} />
  </CardContent></Card>;
}
