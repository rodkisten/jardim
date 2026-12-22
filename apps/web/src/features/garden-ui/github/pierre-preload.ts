type NetworkInformation = {
  saveData?: boolean;
  effectiveType?: string;
};

type NetworkNavigator = Navigator & {
  connection?: NetworkInformation;
};

type RendererModule = typeof import("./PierreDiff");

let rendererPromise: Promise<RendererModule> | undefined;

export function preloadPierreDiff() {
  rendererPromise ??= import("./PierreDiff").catch((error: unknown) => {
    rendererPromise = undefined;
    throw error;
  });

  return rendererPromise;
}

export function canSpeculativelyPreloadPierre() {
  if (typeof navigator === "undefined") {
    return false;
  }

  const connection = (navigator as NetworkNavigator).connection;

  if (connection?.saveData) {
    return false;
  }

  return !["slow-2g", "2g"].includes(connection?.effectiveType ?? "");
}

export function warmPierreDiff() {
  if (!canSpeculativelyPreloadPierre()) {
    return;
  }

  void preloadPierreDiff().catch(() => {
    // Speculative loading must never break the UI.
  });
}
