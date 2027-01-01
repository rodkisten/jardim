import { useEffect, useRef, useState } from "react";
import { wrap } from "comlink";
import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";
import type { RealSearchWorker } from "./real-search.worker";
import type { SemanticDiscovery } from "./semantic-discovery";
import { searchSnapshot } from "./search-snapshot";

type Scope = {
  entries: readonly LifeEntry[];
  contexts: readonly LifeContext[];
  key: string;
};
type State = Scope & {
  phase: "loading" | "ready" | "error";
  report?: SemanticDiscovery;
};

export function useSemanticDiscovery(
  entries: readonly LifeEntry[],
  contexts: readonly LifeContext[],
  anchorIds: readonly string[],
  excludedIds: readonly string[],
) {
  const key = JSON.stringify([anchorIds, excludedIds]);
  const active = useRef<(() => void) | undefined>(undefined);
  const [state, setState] = useState<State>();
  useEffect(
    () => () => {
      active.current?.();
    },
    [entries, contexts, key],
  );

  function cancel() {
    active.current?.();
    setState(undefined);
  }

  function discover() {
    active.current?.();
    const scope = { entries, contexts, key };
    setState({ ...scope, phase: "loading" });
    let worker: Worker;
    try {
      worker = new Worker(new URL("./real-search.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      setState({ ...scope, phase: "error" });
      return;
    }
    const stop = () => {
      clearTimeout(timer);
      worker.terminate();
      if (active.current === stop) active.current = undefined;
    };
    const fail = () => {
      if (active.current !== stop) return;
      stop();
      setState({ ...scope, phase: "error" });
    };
    const timer = setTimeout(fail, 120000);
    active.current = stop;
    worker.addEventListener("error", fail);
    worker.addEventListener("messageerror", fail);
    void wrap<RealSearchWorker>(worker)
      .discover(searchSnapshot(entries, contexts), anchorIds, excludedIds)
      .then((report) => {
        if (active.current !== stop) return;
        stop();
        setState({ ...scope, phase: "ready", report });
      })
      .catch(fail);
  }

  const current =
    state &&
    state.entries === entries &&
    state.contexts === contexts &&
    state.key === key
      ? state
      : undefined;
  return { state: current, discover, cancel };
}
