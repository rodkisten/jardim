import { createContext, useContext, useEffect, useState } from "react";

export interface LifeViewScope {
  key: string;
  cache: Map<string, unknown>;
}

export const LifeViewState = createContext<LifeViewScope | null>(null);

// Ephemeral UI preferences only. Never serialize personal search terms or IDs.
export function useLifeViewState<T>(name: string, initial: T) {
  const scope = useContext(LifeViewState);
  const key = scope ? scope.key + ":" + name : name;
  const cache = scope?.cache;
  const [value, setValue] = useState<T>(() =>
    cache?.has(key) ? (cache.get(key) as T) : initial,
  );

  useEffect(() => {
    if (!cache) return;
    cache.delete(key);
    cache.set(key, value);
    // Bound navigation history even when many contexts are opened.
    if (cache.size > 120) {
      const oldest = cache.keys().next();
      if (!oldest.done) cache.delete(oldest.value);
    }
  }, [cache, key, value]);

  return [value, setValue] as const;
}
