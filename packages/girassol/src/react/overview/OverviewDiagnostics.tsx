export function OverviewDiagnostics({events}:{events:Record<string,unknown>[]}) {
 return <div className="max-h-96 overflow-auto space-y-2">{events.map((event,i)=>{
 const raw=event.diagnostic;
 const d=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
 const level=String(event.level??d.level??d.Level??'info');
 const code=d.code??d.Code;
 const message=d.message??d.Message??event.text??'Diagnóstico';
 return <article key={i} className="rounded-md border border-border p-2 text-xs space-y-1"><div className="flex flex-wrap gap-2"><span className={level==='error'?'text-red-500':level==='warning'?'text-amber-500':'text-muted-foreground'}>{level}</span>{typeof code==='string'&&<code>{code}</code>}{typeof event.diagnosticOccurrence==='number'&&event.diagnosticOccurrence>1&&<span className="text-muted-foreground">×{event.diagnosticOccurrence}</span>}</div><div className="whitespace-pre-wrap break-words text-foreground">{String(message)}</div>{typeof event.text==='string'&&event.text.trim()!==String(message).trim()&&<details><summary className="cursor-pointer text-muted-foreground">Saída original</summary><pre className="whitespace-pre-wrap break-all">{event.text}</pre></details>}</article>;
 })}</div>;
}
