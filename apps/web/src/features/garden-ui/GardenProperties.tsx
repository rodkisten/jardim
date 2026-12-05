import { Button } from '../../components/ui/button';
import { parseGardenBlock } from './schema';
type Props={source:string;onChange:(source:string)=>void};
const labels:Record<string,string>={title:'Título',value:'Valor',max:'Máximo',min:'Mínimo',before:'Antes',after:'Depois',unit:'Unidade',content:'Conteúdo',label:'Rótulo',variant:'Variante',month:'Mês',date:'Data',data:'Dados',items:'Itens',events:'Eventos',initial:'Valor inicial',checked:'Marcado',description:'Descrição'};
export function GardenProperties({source,onChange}:Props){
  const parsed=parseGardenBlock(source);
  if(!parsed.ok)return <p className="text-xs text-muted-foreground">Corrija os valores ou use o modo JSON.</p>;
  const raw:unknown=JSON.parse(source);
  if(!raw || typeof raw!=='object'||Array.isArray(raw))return null;
  const record=raw as Record<string,unknown>;
  function update(key:string,value:unknown){onChange(JSON.stringify({...record,[key]:value},null,2));}
  return <div className="space-y-3">{Object.entries(record).filter(([key])=>!['id','version','type'].includes(key)).map(([key,value])=>{
    const label=labels[key]??key;
    const cls='w-full rounded-md border border-border bg-background px-2 py-2 text-base';
    if(typeof value==='string')return <label key={key} className="block space-y-1 text-xs">{label}{key==='content'||key==='description'?<textarea className={cls} value={value} onChange={e=>update(key,e.target.value)}/>:key==='variant'&&record.type==='chart'?<select className={cls} value={value} onChange={e=>update(key,e.target.value)}>{['bar','line','pie'].map(v=><option key={v}>{v}</option>)}</select>:<input className={cls} value={value} onChange={e=>update(key,e.target.value)}/>}</label>;
    if(typeof value==='number')return <label key={key} className="block space-y-1 text-xs">{label}<input className={cls} type="number" step="any" value={value} onChange={e=>{if(e.target.value!==''&&Number.isFinite(e.target.valueAsNumber))update(key,e.target.valueAsNumber);}}/></label>;
    if(key==='data'&&Array.isArray(value))return <section key={key} className="space-y-2"><p className="text-xs font-medium">Dados do gráfico</p>{value.map((row,i)=> <div key={i} className="flex gap-2"><input aria-label="Rótulo" className={cls+' min-w-0'} value={String(row.label)} onChange={e=>update(key,value.map((r,j)=>j===i?{...r,label:e.target.value}:r))}/><input aria-label="Valor" className={cls+' max-w-24'} type="number" value={row.value} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))update(key,value.map((r,j)=>j===i?{...r,value:e.target.valueAsNumber}:r));}}/><Button type="button" variant="ghost" disabled={value.length<=1} onClick={()=>update(key,value.filter((_,j)=>i!==j))}>×</Button></div>)}<Button type="button" variant="outline" size="sm" onClick={()=>update(key,[...value,{label:'Novo',value:1}])}>Adicionar dado</Button></section>;
    return null;
  })}</div>;
}
