/** Stable CSS identifier without exposing raw IDs or allowing CSS injection. */
export function memoryTransitionName(id: string) {
  return (
    "jardim-memory-" +
    Array.from(id, (char) => char.codePointAt(0)!.toString(16)).join("-")
  );
}
export function memoryTransitionEnabled() {
  return (
    typeof document !== "undefined" &&
    typeof document.startViewTransition === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
