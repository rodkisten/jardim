interface RegistrationOptions {
  immediate?: boolean;
  onOfflineReady?: () => void;
  onNeedRefresh?: () => void;
  onRegisterError?: (error: unknown) => void;
}

export function registerSW(
  options: RegistrationOptions = {},
): (reload?: boolean) => Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return async () => {};
  }

  const serviceWorker = navigator.serviceWorker;

  let registration: ServiceWorkerRegistration | undefined;
  let reloadRequested = false;

  const observed = new WeakSet<ServiceWorker>();

  const observe = (worker: ServiceWorker | null) => {
    if (!worker || observed.has(worker)) return;

    observed.add(worker);

    const check = () => {
      if (worker.state !== "installed") return;

      if (serviceWorker.controller) {
        options.onNeedRefresh?.();
      }
    };

    worker.addEventListener("statechange", check);
    check();
  };

  const initialize = async () => {
    registration = await serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });

    if (registration.waiting) {
      options.onNeedRefresh?.();
    }

    observe(registration.installing);

    registration.addEventListener("updatefound", () => {
      observe(registration?.installing ?? null);
    });
  };

  const ready = initialize().catch((error: unknown) => {
    options.onRegisterError?.(error);
  });

  serviceWorker.addEventListener("controllerchange", () => {
    if (!reloadRequested) return;

    reloadRequested = false;
    window.location.reload();
  });

  return async (reload = true) => {
    await ready;

    if (!registration) return;

    const waiting = registration.waiting;

    if (waiting) {
      reloadRequested = reload;
      waiting.postMessage({ type: "SKIP_WAITING" });
      return;
    }

    await registration.update();
  };
}
