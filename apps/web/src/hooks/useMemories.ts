import { measureAsync } from "../app/observability/performance";
import { db } from "../utils/db";
import { liveQuery } from "dexie";
import { useSyncExternalStore } from "react";
import type { Memory } from "@rodkisten/jardim-contracts";

type State = { memories: Memory[]; loading: boolean; error: string | null };
const serverSnapshot: State = { memories: [], loading: true, error: null };
let snapshot: State = serverSnapshot;
const listeners = new Set<() => void>();
let subscription: { unsubscribe(): void } | undefined;

function publish(next: State) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  subscription ??= liveQuery(() =>
    measureAsync("dexie.query", () =>
      db.memories.orderBy("createdAt").reverse().toArray(),
    ),
  ).subscribe({
    next: (memories) => publish({ memories, loading: false, error: null }),
    error: (error: unknown) =>
      publish({
        ...snapshot,
        loading: false,
        error:
          error instanceof Error
            ? error.message
            : "Não foi possível abrir suas memórias.",
      }),
  });
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      subscription?.unsubscribe();
      subscription = undefined;
    }
  };
}

function getSnapshot() {
  return snapshot;
}

export function useMemories() {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);
}
