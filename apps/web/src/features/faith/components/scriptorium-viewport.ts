import { useEffect, useRef, type RefObject } from "react";
export function chapterLabel(reference: string) {
  return reference
    .replace(/^CAPÍTULO · /, "")
    .replace(/ · \d+$/, "")
    .replace(/^Front matter$/i, "Preliminares")
    .replace(/\bBook\b/gi, "Livro")
    .replace(/\bLecture\b/gi, "Catequese")
    .replace(/\bHomily\b/gi, "Homilia")
    .replace(/\bOration\b/gi, "Discurso")
    .replace(/\bChapter\b/gi, "Capítulo");
}
export function readingPercent(
  ordinal: number,
  fraction: number,
  lastOrdinal?: number,
) {
  if (lastOrdinal === undefined || lastOrdinal < 0) return 0;
  return Math.max(
    0,
    Math.min(
      100,
      Math.floor(
        (100 * (ordinal + Math.max(0, Math.min(1, fraction)))) /
          (lastOrdinal + 1),
      ),
    ),
  );
}
type Viewport = {
  ordinal: number;
  fraction: number;
  reference: string;
  scrolled: boolean;
};
/** Capture scroll on both document and nested mobile/fullscreen containers. */
export function useReadingViewport(
  reader: RefObject<HTMLElement | null>,
  data: unknown,
  fullscreen: boolean,
  preliminary: boolean,
  onChange: (value: Viewport) => void,
) {
  const callback = useRef(onChange);
  useEffect(() => {
    callback.current = onChange;
  }, [onChange]);
  useEffect(() => {
    const element = reader.current;
    if (!element || !data) return;
    let frame = 0;
    let last = "";
    let previousPosition = -1;
    let shadow = false;
    const measure = () => {
      frame = 0;
      const toolbar = element.querySelector(".scriptorium-toolbar");
      const edge =
        Math.max(0, toolbar?.getBoundingClientRect().bottom ?? 0) +
        Math.min(72, window.innerHeight * 0.1);
      const nodes = Array.from(
        element.querySelectorAll<HTMLElement>("[data-reading-ordinal]"),
      );
      const current =
        nodes.find((node) => node.getBoundingClientRect().bottom > edge) ??
        nodes.at(-1);
      if (!current) return;
      const rect = current.getBoundingClientRect();
      const fraction = Math.max(
        0,
        Math.min(1, (edge - rect.top) / Math.max(rect.height, 1)),
      );
      const ordinal = Number(current.dataset.readingOrdinal);
      const awayFromTop =
        element.getBoundingClientRect().top < -2 || element.scrollTop > 2;
      const readingPosition = ordinal + fraction;
      if (!awayFromTop) shadow = false;
      else if (
        previousPosition < 0 ||
        readingPosition > previousPosition + 0.0001
      )
        shadow = true;
      else if (readingPosition < previousPosition - 0.0001) shadow = false;
      previousPosition = readingPosition;
      const scrolled = shadow;
      const key = [ordinal, Math.floor(fraction * 100), scrolled].join(":");
      if (key === last) return;
      last = key;
      callback.current({
        ordinal,
        fraction,
        reference: current.dataset.readingReference ?? "",
        scrolled,
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [reader, data, fullscreen, preliminary]);
}
