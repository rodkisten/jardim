import { useEffect, useRef, useState } from "react";
import { Button } from "@rodkisten/girassol/react";
import { fingerprintFile, timeline, type Geo } from "./google-timeline";

type Checkpoint = {fingerprint: string; cursor: number; valid: number; duplicates: number; invalid: number; complete: boolean; visits?: number; movements?: number; first_at?: string | null; last_at?: string | null};
type Remote = {sources: Checkpoint[]; records: {id: string; payload: Geo}[]; next: string | null};
const endpoint = "/v2/life/ingest";
async function request<T>(path: string, signal: AbortSignal, body?: unknown): Promise<T> {
  const response = await fetch(endpoint + path, {credentials: "same-origin", cache: "no-store", signal,
    ...(body === undefined ? {} : {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)})});
  if (!response.ok) throw new Error(response.status === 409 ? "Checkpoint em conflito. Selecione o mesmo arquivo para retomar." : "Persistência geográfica indisponível. Retome quando conectado.");
  return response.json() as Promise<T>;
}
const size = (n: number) => (n / (1024*1024)).toFixed(1) + " MiB";
export function LifeGeoImport() {
  const [file,setFile] = useState<File>();
  const [format,setFormat] = useState("");
  const [state,setState] = useState("Selecione um JSON do Google Maps");
  const [bytes,setBytes] = useState(0);
  const [found,setFound] = useState(0);
  const [checkpoint,setCheckpoint] = useState<Checkpoint>();
  const [remote,setRemote] = useState<Remote>();
  const [busy,setBusy] = useState(false);
  const [online,setOnline] = useState(true);
  const [source,setSource] = useState<string>();
  const controller = useRef<AbortController | undefined>(undefined);
  const active = useRef(false);
  const load = async (key?: string, after?: string) => {
    const signal = AbortSignal.timeout(30000);
    const params = new URLSearchParams();
    if (key) params.set("fingerprint",key);
    if (after) params.set("after",after);
    const result = await request<Remote>("?"+params,signal);
    if (key && result.sources[0]) setCheckpoint(result.sources[0]);
    setRemote(previous => after && previous ? {...result,records:[...previous.records,...result.records].slice(-250)} : result);
  };
  useEffect(() => {
    const change = () => setOnline(navigator.onLine);
    change();
    window.addEventListener("online",change); window.addEventListener("offline",change);
    void load().catch(() => undefined);
    return () => {controller.current?.abort(); window.removeEventListener("online",change); window.removeEventListener("offline",change);};
  }, []);
  async function select(selected?: File) {
    if (active.current) return;
    controller.current?.abort();
    setFile(selected); setCheckpoint(undefined); setFormat(""); setFound(0); setBytes(0);
    if (!selected) return;
    if (/\.zip$/i.test(selected.name)) {setState("ZIP/ZIP64 ainda não está habilitado. Selecione o JSON extraído."); return;}
    const abort = new AbortController(); controller.current = abort; setBusy(true); active.current = true;
    try {
      setState("Detectando formato");
      for await (const row of timeline(selected,abort.signal)) {setFormat(row.format); break;}
      setState("Arquivo pronto para confirmação");
    } catch {setState("Formato inválido ou não reconhecido");}
    finally {setBusy(false); active.current=false;}
  }
  async function run() {
    if (!file || !format || active.current) return;
    const chosen = file, abort = new AbortController(); controller.current=abort; active.current=true;
    setBusy(true); setFound(0); setBytes(0);
    try {
      setState("Lendo fingerprint");
      const key = await fingerprintFile(chosen,abort.signal,setBytes);
      setState("Consultando checkpoint remoto");
      const existing = await request<Remote>("?fingerprint="+key,abort.signal);
      let confirmed = existing.sources[0];
      if (confirmed) setCheckpoint(confirmed);
      setSource(key);
      if (confirmed?.complete) {setState("Concluído anteriormente"); await load(key); return;}
      let cursor = 0, start = confirmed?.cursor ?? 0;
      let items: (Geo|null)[]=[];
      const batchSize = 100;
      async function flush(complete: boolean) {
        abort.signal.throwIfAborted();
        if (!navigator.onLine) throw new Error("Aguardando conexão. Selecione o mesmo arquivo e retome.");
        setState("Persistindo lote no PostgreSQL");
        // Server checkpoint and receipt are canonical: retry after cancellation/lost response reads server first.
        const next = await request<Checkpoint>("",abort.signal,{fingerprint:key,start,items,complete});
        if (next.cursor !== start+items.length || next.fingerprint !== key || next.complete !== complete) throw new Error("Confirmação inesperada; retome consultando o checkpoint");
        confirmed=next; start=next.cursor; items=[]; setCheckpoint(next); setState("Confirmado remotamente");
      }
      setBytes(0); setState("Lendo e normalizando");
      for await (const row of timeline(chosen,abort.signal,setBytes)) {
        for (const item of row.items) {
          abort.signal.throwIfAborted(); cursor++;
          if (cursor <= start) continue;
          items.push(item);
          if (items.length>=batchSize) await flush(false);
        }
        setFound(cursor);
      }
      if (cursor<start) throw new Error("Arquivo não corresponde ao checkpoint");
      await flush(true);
      setFound(cursor); setBytes(chosen.size); setState("Concluído · persistência remota confirmada");
      await load(key);
    } catch (error) {
      setState(abort.signal.aborted ? "Pausado · selecione o mesmo arquivo para retomar" : error instanceof Error ? error.message : "Falha recuperável");
    } finally {setBusy(false); active.current=false;}
  }
  async function removeSource() {
    if (!checkpoint || !source || checkpoint.fingerprint !== source || active.current) return;
    if (!window.confirm("Excluir esta importação e os pontos sem outras fontes? Esta ação não altera lembranças.")) return;
    try {
      const response = await fetch(endpoint+"?"+new URLSearchParams({fingerprint:source,cursor:String(checkpoint.cursor)}),{method:"DELETE",credentials:"same-origin",signal:AbortSignal.timeout(30000)});
      if (!response.ok) throw new Error();
      setSource(undefined);setCheckpoint(undefined);setState("Importação excluída");
      await load();
    } catch {setState("Exclusão não confirmada. Consulte o PostgreSQL novamente.");}
  }
  return <section className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3">
    <h2 className="font-medium">Histórico geográfico · Google Maps</h2>
    <p className="text-sm text-muted-foreground">Importe o JSON da Timeline ou do Takeout. O arquivo original não é enviado; coordenadas e evidências normalizadas são gravadas no PostgreSQL. Não equivale a presença comprovada.</p>
    <input aria-label="Arquivo Google Maps" type="file" accept=".json,application/json" disabled={busy} onChange={event => void select(event.target.files?.[0])} className="w-full min-w-0 text-sm file:mr-2 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2" />
    {file && <p className="break-all text-xs text-muted-foreground">{file.name} · {size(file.size)} · {format || "Formato pendente"}</p>}
    {file && <progress aria-label="Leitura do arquivo" className="w-full" max={Math.max(file.size,1)} value={bytes}/>}
    <p role="status" className="text-sm">{state} · {online ? "Online" : "Offline"}</p>
    <p className="text-xs text-muted-foreground">Lidos {size(bytes)} · ocorrências encontradas {found}</p>
    {checkpoint && <div className="space-y-1 text-xs"><p>Checkpoint remoto: {checkpoint.cursor}</p><p>Válidos {checkpoint.valid} · novos {checkpoint.valid-checkpoint.duplicates} · duplicados {checkpoint.duplicates} · inválidos {checkpoint.invalid}</p>{checkpoint.visits !== undefined && <p>Visitas {checkpoint.visits} · deslocamentos {checkpoint.movements}</p>}{checkpoint.first_at && checkpoint.last_at && <p>Período: {new Date(checkpoint.first_at).toLocaleDateString()} – {new Date(checkpoint.last_at).toLocaleDateString()}</p>}</div>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={!format || busy || !online} onClick={()=>void run()}>Importar / retomar</Button>
      {busy && <Button type="button" variant="outline" onClick={()=>controller.current?.abort()}>Pausar</Button>}
      <Button type="button" variant="outline" disabled={busy} onClick={()=>void load(source).catch(()=>setState("Consulta remota indisponível"))}>Consultar PostgreSQL</Button>
      {source && checkpoint && <Button type="button" variant="outline" disabled={busy} onClick={()=>void removeSource()}>Excluir importação</Button>}
    </div>
    {remote && <div className="space-y-2">
      <p className="text-sm font-medium">Fontes confirmadas remotamente</p>
      {source && <Button variant="outline" onClick={()=>{setSource(undefined);setCheckpoint(undefined);void load().catch(()=>setState("Consulta remota indisponível"));}}>Todas as fontes</Button>}
      {remote.sources.map(s => <Button key={s.fingerprint} variant="outline" className="h-auto w-full justify-start text-left" onClick={()=>{setSource(s.fingerprint);setCheckpoint(s);void load(s.fingerprint).catch(()=>setState("Consulta remota indisponível"));}}>
        {s.fingerprint.slice(0,12)} · {s.cursor} ocorrências · {s.complete ? "Concluído" : "Parcial"}
      </Button>)}
      {remote.records.map(r => <div key={r.id} className="rounded-lg border border-border/60 p-2 text-xs">
        <p>{r.payload.kind === "visit" ? "Visita inferida" : r.payload.kind === "movement" ? "Atividade inferida" : "Ponto"} · {r.payload.provenance}</p>
        <p>{new Date(r.payload.at).toLocaleString()} · {r.payload.lat.toFixed(5)}, {r.payload.lon.toFixed(5)}</p>
      </div>)}
      {remote.next && <Button variant="outline" onClick={()=>void load(source,remote.next ?? undefined).catch(()=>setState("Consulta remota indisponível"))}>Mais registros</Button>}
    </div>}
  </section>;
}
