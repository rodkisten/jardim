import { measureAsync } from "../app/observability/performance";

type Task = { key: string; run: () => Promise<unknown> };

const pending: Task[] = [];
const active = new Set<string>();
const completed = new Map<string, number>();
const concurrency = 2;
const capacity = 8;
const ttl = 30_000;

function drain() {
  while (active.size < concurrency && pending.length) {
    const task = pending.shift()!;
    active.add(task.key);
    void Promise.resolve()
      .then(() => measureAsync("route.preload", task.run))
      .then(() => {
        completed.set(task.key, Date.now());
        if (completed.size > 128)
          completed.delete(completed.keys().next().value!);
      })
      .catch(() => {})
      .finally(() => {
        active.delete(task.key);
        drain();
      });
  }
}

export function enqueueRoutePreload(key: string, run: Task["run"]) {
  if (
    active.has(key) ||
    pending.some((task) => task.key === key) ||
    Date.now() - (completed.get(key) ?? 0) < ttl
  ) {
    return () => {};
  }
  const task = { key, run };
  if (pending.length >= capacity) pending.shift();
  pending.push(task);
  drain();
  return () => {
    const index = pending.indexOf(task);
    if (index >= 0) pending.splice(index, 1);
  };
}
