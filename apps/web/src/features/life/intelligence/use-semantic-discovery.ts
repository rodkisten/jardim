import { useEffect, useRef, useState } from "react";
import { wrap } from "comlink";
import type { LifeContext, LifeEntry } from "@rodkisten/jardim-contracts/life";
import type { RealSearchWorker } from "./real-search.worker";
import type { SemanticDiscovery } from "./semantic-discovery";
import type { OrganizationSuggestions } from "./organization-suggestions";
import { searchSnapshot } from "./search-snapshot";

type Scope = {
  entries: readonly LifeEntry[];
  contexts: readonly LifeContext[];
  key: string;
};
type State = Scope & {
  phase: "loading" | "ready" | "error";
  report?: SemanticDiscovery & { organization?: OrganizationSuggestions };
  progress?: ReturnType<RealSearchWorker["status"]>;
};

export function useSemanticDiscovery(
  entries: readonly LifeEntry[],
  contexts: readonly LifeContext[],
  anchorIds: readonly string[],
  excludedIds: readonly string[],
  mode: "connections" | "organization" = "connections",
) {
  const key = JSON.stringify([mode, anchorIds, excludedIds]);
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

  function run(refresh: boolean) {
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
      if (poll !== undefined) clearInterval(poll);
      worker.terminate();
      if (active.current === stop) active.current = undefined;
    };
    const fail = () => {
      if (active.current !== stop) return;
      stop();
      setState({ ...scope, phase: "error" });
    };
    const timer = setTimeout(fail, refresh ? 180000 : 120000);
    let poll: ReturnType<typeof setInterval> | undefined;
    active.current = stop;
    worker.addEventListener("error", fail);
    worker.addEventListener("messageerror", fail);
    const remote = wrap<RealSearchWorker>(worker);
    const snapshot = searchSnapshot(entries, contexts);
    async function execute() {
      if (refresh) {
        let polling = false;
        poll = setInterval(() => {
          if (polling || active.current !== stop) return;
          polling = true;
          void remote.status().then((progress) => {
            if (active.current === stop) setState({ ...scope, phase: "loading", progress });
          }).catch(() => {}).finally(() => { polling = false; });
        }, 500);
        await remote.load();
        clearTimeout(timer);
        if (active.current !== stop) return;
        await remote.index(snapshot);
      }
      if (active.current !== stop) return;
      const report = mode === "organization"
        ? await remote.organize(snapshot, anchorIds[0] ?? "")
        : await remote.discover(snapshot, anchorIds, excludedIds);
      if (active.current !== stop) return;
      stop();
      setState({ ...scope, phase: "ready", report });
    }
    void execute().catch(fail);
  }

  const current =
    state &&
    state.entries === entries &&
    state.contexts === contexts &&
    state.key === key
      ? state
      : undefined;
  return { state: current, discover: () => run(false), refreshAndDiscover: () => run(true), cancel };
}
