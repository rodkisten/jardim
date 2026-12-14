import {useEffect,useState} from "react";
import {useLiveQuery} from "dexie-react-hooks";
import {studioDb} from "../studio-store";
import {enhanceRecordedVoice} from "../../media/components/voiceNeuralFinalize";
function Preview({blob,label}:{blob:Blob;label:string}){
  const [url,setUrl]=useState("");
  useEffect(()=>{const next=URL.createObjectURL(blob);setUrl(next);return()=>URL.revokeObjectURL(next);},[blob]);
  return <div className="space-y-1"><p className="text-xs text-muted-foreground">{label}</p>{url&&<audio className="w-full" controls preload="metadata" src={url}/>}</div>;
}
export function StudioMasterLab({id,raw,processed}:{id:string;raw?:Blob;processed:Blob}){
  const versions=useLiveQuery(()=>studioDb.masters.where("recordingId").equals(id).toArray(),[id],[]);
  const [strength,setStrength]=useState(15);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  return <section className="space-y-4 rounded-2xl border border-border p-4">
    <h2 className="font-medium">Laboratório de masterização</h2>
    <p className="text-xs text-muted-foreground">Versões locais independentes, sempre a partir do mesmo RAW. Alvo −16 LUFS, limitado pelos picos.</p>
    {raw?.size?<Preview blob={raw} label="RAW original"/>:<p className="text-sm">RAW indisponível. Não é possível gerar uma comparação controlada.</p>}
    <Preview blob={processed} label="Master original"/>
    <div className="flex flex-wrap gap-2">{[0,15,25,35,50].map(n=><button key={n} type="button" disabled={busy} aria-pressed={strength===n} className={strength===n?"rounded-lg bg-primary px-3 py-2 text-primary-foreground":"rounded-lg border px-3 py-2"} onClick={()=>setStrength(n)}>{n}%</button>)}</div>
    <button type="button" disabled={busy||!raw?.size||versions.length>=10} className="rounded-lg border px-3 py-2 text-sm" onClick={async()=>{
      if(!raw)return;
      setBusy(true);setError("");
      try{
        let metrics:Record<string,unknown>|undefined;
        const blob=await enhanceRecordedVoice(raw,strength/100,192000,true,m=>{metrics=m;});
        if(blob===raw||!metrics)throw new Error("Processamento indisponível");
        await studioDb.masters.add({id:crypto.randomUUID(),recordingId:id,createdAt:Date.now(),strength,blob,metrics});
      }catch{setError("Não foi possível gerar a versão. O original foi preservado.");}finally{setBusy(false);}
    }}>{busy?"Processando…":"Gerar versão de masterização"}</button>
    {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
    {versions.length>=10&&<p className="text-xs">Limite de dez versões locais por gravação.</p>}
    {[...versions].sort((a,b)=>b.createdAt-a.createdAt).map(v=><div key={v.id} className="space-y-2 border-t pt-3">
      <Preview blob={v.blob} label={"RNNoise "+v.strength+"% · "+new Date(v.createdAt).toLocaleString("pt-BR")}/>
      <button type="button" className="text-xs text-muted-foreground" onClick={()=>{if(confirm("Excluir apenas esta versão?"))void studioDb.masters.delete(v.id);}}>Excluir versão</button>
    </div>)}
  </section>;
}
