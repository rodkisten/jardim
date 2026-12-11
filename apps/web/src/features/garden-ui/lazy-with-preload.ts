import { createElement, lazy, type ComponentType } from 'react';

export function lazyWithPreload<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  let pending: Promise<{ default: ComponentType<P> }> | undefined;
  const loadWithRetry = async () => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await load();
      } catch (error) {
        if (attempt >= 2) throw error;
        await new Promise<void>((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
      }
    }
  };
  let current = lazy(preload);
  function preload() {
    return (pending ??= loadWithRetry().catch((error: unknown) => {
      pending = undefined;
      current = lazy(preload);
      throw error;
    }));
  }
  function Component(props: P) {
    return createElement(current as unknown as ComponentType<P>, props);
  }
  return { Component, preload };
}
