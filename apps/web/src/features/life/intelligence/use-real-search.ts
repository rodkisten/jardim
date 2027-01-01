import { useEffect, useRef, useState } from "react";
import { wrap, type Remote } from "comlink";
import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";
import type { RealSearchWorker } from "./real-search.worker";
import { searchSnapshot } from "./search-snapshot";
import { clearSemanticCache } from "./real-vector-cache";

type Result = Awaited<ReturnType<RealSearchWorker["search"]>>;
type Progress = ReturnType<RealSearchWorker["status"]>;
type Session = {
  worker: Worker;
  remote: Remote<RealSearchWorker>;
  entries: readonly LifeEntry[];
  contexts: readonly LifeContext[];
};

function pollWorkerProgress(
  current: Session,
  live: () => boolean,
  update: (progress: Progress) => void,
) {
  let pending = false;
  const timer = setInterval(() => {
    if (pending || !live()) return;
    pending = true;
    void current.remote
      .status()
      .then((value) => {
        if (live()) update(value);
      })
      .catch(() => {})
      .finally(() => {
        pending = false;
      });
  }, 350);
  return () => clearInterval(timer);
}

export function useRealSearch(
  entries: readonly LifeEntry[],
  contexts: readonly LifeContext[],
) {
  const session = useRef<Session | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [progress, setProgress] = useState<Progress>();
  const [visibleSession, setVisibleSession] = useState<Session>();
  const [report, setReport] = useState<{ session: Session; value: Result }>();
  const [message, setMessage] = useState("");
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const worker = new Worker(
      new URL("./real-search.worker.ts", import.meta.url),
      { type: "module" },
    );
    const current = {
      worker,
      remote: wrap<RealSearchWorker>(worker),
      entries,
      contexts,
    };
    session.current = current;
    const live = () => session.current === current;
    const fail = () => {
      if (!live()) return;
      worker.terminate();
      session.current = null;
      setEnabled(false);
      setMessage(
        "Não foi possível concluir a operação local. Retome para tentar novamente.",
      );
    };
    worker.addEventListener("error", fail);
    worker.addEventListener("messageerror", fail);
    const stopPolling = pollWorkerProgress(current, live, setProgress);
    const timer = setTimeout(fail, 180000);
    queueMicrotask(() => {
      if (!live()) return;
      setVisibleSession(current);
      setReport(undefined);
      setProgress(undefined);
    });
    const run = async () => {
      try {
        await current.remote.load();
        clearTimeout(timer);
        if (!live()) return;
        const indexed = await current.remote.index(
          searchSnapshot(entries, contexts),
        );
        if (live()) setProgress(indexed);
      } catch {
        fail();
      }
    };
    void run();
    return () => {
      clearTimeout(timer);
      stopPolling();
      worker.terminate();
      if (live()) session.current = null;
    };
  }, [enabled, entries, contexts]);

  function pause() {
    session.current?.worker.terminate();
    session.current = null;
    setEnabled(false);
    setReport(undefined);
    setVisibleSession(undefined);
    setProgress(undefined);
  }

  function start() {
    setMessage("");
    setEnabled(true);
  }

  async function clear() {
    pause();
    setClearing(true);
    try {
      await clearSemanticCache();
      setMessage("Cache local removido. Suas lembranças foram preservadas.");
    } catch {
      setMessage("Não foi possível remover todo o cache. Tente novamente.");
    } finally {
      setClearing(false);
    }
  }

  async function search(query: string) {
    const current = session.current;
    if (
      !current ||
      current.entries !== entries ||
      current.contexts !== contexts ||
      progress?.phase !== "ready" ||
      !progress.indexed
    )
      return;
    setReport(undefined);
    setProgress({ ...progress, phase: "searching" });
    try {
      const value = await current.remote.search(query);
      if (session.current === current) {
        setReport({ session: current, value });
        const next = await current.remote.status();
        if (session.current === current) setProgress(next);
      }
    } catch {
      if (session.current !== current) return;
      pause();
      setMessage(
        "O índice mudou ou ficou indisponível. Retome para atualizar.",
      );
    }
  }

  const current =
    enabled &&
    visibleSession !== undefined &&
    visibleSession.entries === entries &&
    visibleSession.contexts === contexts;
  return {
    enabled,
    clearing,
    message,
    start,
    pause,
    clear,
    search,
    progress: current ? progress : undefined,
    report:
      current && report && report.session === visibleSession
        ? report.value
        : undefined,
    clearReport: () => setReport(undefined),
  };
}
