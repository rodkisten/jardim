import {
  createElement,
  lazy,
  type ComponentType,
  type ComponentProps,
} from "react";

export function lazyWithPreload<T extends ComponentType<any>>(
  load: () => Promise<{ default: T }>,
) {
  let pending: Promise<{ default: T }> | undefined;
  const loadWithRetry = async () => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await load();
      } catch (error) {
        if (attempt >= 2) throw error;
        await new Promise<void>((resolve) =>
          setTimeout(resolve, 250 * 2 ** attempt),
        );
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
  function Component(props: ComponentProps<T>) {
    return createElement(
      current as unknown as ComponentType<ComponentProps<T>>,
      props,
    );
  }
  return { Component, preload };
}
