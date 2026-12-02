import { useState } from 'react';
import { useOracle } from '../hooks/useOracle';
import { useModules } from '../hooks/useModules';
import { OracleResponse } from './OracleResponse';
import { astroContext } from '../utils/astro-context';
import type { HouseSystem } from '../utils/astro-houses';
export type AtlasTarget = {kind:'planet'|'sign'|'house'|'aspect'|'element'|'modality'|'axis'|'overview';label:string};
export function AtlasInterpretation({target,instant,latitude,longitude,system}:{target:AtlasTarget;instant:string;latitude?:number|null;longitude?:number|null;system:HouseSystem}) {
 const preferences=useModules();
 const [consent,setConsent]=useState(false);
 const result=useOracle<AtlasTarget>('astro',focus=>({model:preferences.oracleModel,...astroContext(new Date().toISOString(),instant,latitude,longitude,system),focus}));
 if(!preferences.oracle||!preferences.oracleAstro)return <p className="text-sm text-muted-foreground">Ative o Oráculo Astro nas configurações para gerar interpretações.</p>;
 return <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
 <h3 className="jardim-editorial text-xl">{target.label}</h3>
 <p className="text-sm text-muted-foreground">Interpretação simbólica deste ponto no contexto do mapa exibido.</p>
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>Autorizo enviar as posições calculadas, casas, aspectos, elementos, modalidades e instruções à IA da Cloudflare, sem nome ou coordenadas de nascimento.</label>
 <button type="button" className="min-h-11 w-full rounded-xl bg-primary px-3 text-primary-foreground disabled:opacity-50" disabled={!consent||result.isPending} onClick={()=>{result.mutate(target);setConsent(false);}}>✧ Interpretar com o Oráculo</button>
 {result.isPending&&<button type="button" className="min-h-11" onClick={result.cancel}>Parar geração</button>}
 <OracleResponse pending={result.isPending} data={result.data} error={result.isError} errorMessage={result.errorMessage} onClear={result.reset}/>
 </section>;
}
