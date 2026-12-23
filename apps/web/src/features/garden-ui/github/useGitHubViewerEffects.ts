import { useEffect, type RefObject } from "react";

export function useGitHubViewerEffects(
  expanded: boolean,
  onClose: () => void,
  focusRequest: number,
  codeViewerRef: RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    if (!expanded) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing)
        return;

      const target = event.target;

      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, [contenteditable="true"]')
      )
        return;

      event.preventDefault();
      event.stopPropagation();
      onClose();
    }

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [expanded, onClose]);

  useEffect(() => {
    if (!focusRequest) return;

    const frame = requestAnimationFrame(() => {
      const element = codeViewerRef.current;
      if (!element) return;

      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      element.focus({ preventScroll: true });
      element.scrollIntoView({
        behavior: reducedMotion ? "instant" : "smooth",
        block: "start",
        inline: "nearest",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [focusRequest, codeViewerRef]);
}
