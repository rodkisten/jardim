export function OverviewBuildSteps({events}:{events:Record<string,unknown>[]}) {
 return <ol className="max-h-96 overflow-auto divide-y divide-border">{events.map((event,i)=>{
 const level=String(event.level??'info');
 const color=level==='error'?'text-red-500':level==='success'?'text-emerald-500':level==='warning'?'text-amber-500':'text-muted-foreground';
 return <li key={i} className="flex items-start gap-2 py-2 text-xs"><span className={color}>{level==='success'?'✓':level==='error'?'×':level==='warning'?'!':'·'}</span><div className="min-w-0 flex-1"><div className="break-words text-foreground">{String(event.label??event.kind??'Etapa')}</div>{typeof event.namespace==='string'&&<div className="text-muted-foreground">{event.namespace}</div>}</div>{typeof event.durationMs==='number'&&<span className="shrink-0 tabular-nums text-muted-foreground">{event.durationMs} ms</span>}</li>;
 })}</ol>;
}
