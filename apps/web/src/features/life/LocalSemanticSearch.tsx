import { useEffect, useRef, useState } from "react";
import { wrap, type Remote } from "comlink";
import { Button } from "@rodkisten/girassol/react";
import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";
import type { RealSearchWorker } from "./intelligence/real-search.worker";
import { searchSnapshot } from "./intelligence/search-snapshot";

type Result = Awaited<ReturnType<RealSearchWorker["search"]>>;
type Session = { worker: Worker; remote: Remote<RealSearchWorker> };
type Props = {
  entries: readonly LifeEntry[];
  contexts: readonly LifeContext[];
  onOpen: (id: string) => void;
};

export function LocalSemanticSearch({ entries, contexts, onOpen }: Props) {
  const session = useRef<Session | null>(null);
  const [state, setState] = useState<"off" | "loading" | "ready" | "searching" | "failed">("off");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{snapshot: Props["entries"]; contexts: Props["contexts"]; report: Result}>();
  const stop = () => {
    session.current?.worker.terminate();
    session.current = null;
    setResult(undefined);
    setState("off");
  };
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setResult(undefined);
      if (!session.current) setState("off");
    });
    return () => {
      cancelled = true;
      session.current?.worker.terminate();
      session.current = null;
    };
  }, [entries, contexts]);
  const start = async () => {
    if (session.current) return;
    const worker = new Worker(new URL("./intelligence/real-search.worker.ts", import.meta.url), { type: "module" });
    const current = {worker, remote: wrap<RealSearchWorker>(worker)};
    session.current = current;
    setState("loading");
    const fail = () => {
      if (session.current !== current) return;
      worker.terminate();
      session.current = null;
      setState("failed");
    };
    worker.addEventListener("error", fail);
    worker.addEventListener("messageerror", fail);
    const timeout = setTimeout(fail, 180000);
    try {
      await current.remote.load();
      if (session.current === current) setState("ready");
    } catch {
      fail();
    } finally {
      clearTimeout(timeout);
    }
  };
  const run = async () => {
    const current = session.current;
    if (!current || state !== "ready" || !query.trim()) return;
    setState("searching");
    setResult(undefined);
    try {
      const report = await current.remote.search(searchSnapshot(entries, contexts), query);
      if (session.current !== current) return;
      setResult({ snapshot: entries, contexts, report });
      setState("ready");
    } catch {
      if (session.current !== current) return;
      stop();
      setState("failed");
    }
  };
  const report = result?.snapshot === entries && result.contexts === contexts ? result.report : undefined;
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-serif text-lg">Busca semântica local</h2>
      {state === "off" || state === "failed" ? (
        <>
          <p className="text-xs text-muted-foreground">Baixa cerca de 135 MB de pesos e tokenizer, mais o runtime WASM. Processa suas lembranças somente neste dispositivo, sem API de IA. A primeira execução pode ser lenta. A conversão ONNX não declara licença separada do E5 original MIT.</p>
          {state === "failed" && <p role="alert" className="text-sm text-muted-foreground">Não foi possível iniciar o modelo. A busca por texto continua disponível.</p>}
          <Button type="button" variant="outline" onClick={() => void start()}>Ativar modelo local</Button>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <p role="status" className="text-xs text-muted-foreground">{state === "loading" ? "Carregando modelo..." : state === "searching" ? "Indexando e buscando localmente..." : "Modelo local ativo"}</p>
            <Button type="button" size="sm" variant="ghost" onClick={stop}>Desativar</Button>
          </div>
          {state !== "loading" && <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void run(); }}>
            <input className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-base" aria-label="Consulta semântica" placeholder="Descreva uma lembrança" value={query} maxLength={300} disabled={state !== "ready"} onChange={(event) => { setQuery(event.target.value); setResult(undefined); }} />
            <Button type="submit" disabled={state !== "ready" || !query.trim()}>Buscar</Button>
          </form>}
          {report && <div className="space-y-2">
            <p className="text-xs text-muted-foreground">{report.indexed} de {report.total} lembranças processadas semanticamente. Busca textual em todo o acervo. Similaridade não é confirmação.</p>
            {report.hits.map((hit) => <Button key={hit.id} type="button" variant="outline" className="h-auto w-full justify-start whitespace-normal py-2 text-left" onClick={() => onOpen(hit.id)}>{hit.evidence?.text ?? "Abrir lembrança"}</Button>)}
            {!report.hits.length && <p className="text-sm text-muted-foreground">Nenhum resultado.</p>}
          </div>}
        </>
      )}
    </section>
  );
}
