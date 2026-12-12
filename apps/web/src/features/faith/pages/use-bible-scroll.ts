import { useEffect, useLayoutEffect, useRef } from "react";

export function useBibleScroll(options: {
  enabled: boolean;
  onChapter: (chapter: number, book?: string) => void;
  onPrevious: () => void;
  onPreload: () => void;
  pageCount: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const pending = useRef<{ chapter: string; book: string; top: number } | null>(
    null,
  );
  useLayoutEffect(() => {
    const saved = pending.current;
    if (!saved || !root.current) return;
    const section = Array.from(
      root.current.querySelectorAll<HTMLElement>("[data-bible-chapter]"),
    ).find(
      (section) =>
        section.dataset.bibleChapter === saved.chapter &&
        (section.dataset.bibleBook ?? "") === saved.book,
    );
    if (
      section &&
      root.current.querySelector<HTMLElement>("[data-bible-chapter]") !==
        section
    ) {
      window.scrollBy({
        top: section.getBoundingClientRect().top - saved.top,
        behavior: "instant",
      });
      pending.current = null;
    }
  }, [options.pageCount]);
  const callbacks = useRef(options);
  useEffect(() => {
    callbacks.current = options;
  }, [options]);
  useEffect(() => {
    if (!options.enabled || !root.current || !sentinel.current) return;
    const container = root.current;
    const end = sentinel.current;
    let frame = 0;
    let active = "";
    const update = () => {
      frame = 0;
      const sections = Array.from(
        container.querySelectorAll<HTMLElement>("[data-bible-chapter]"),
      );
      const visible = sections.findLast(
        (section) => section.getBoundingClientRect().top <= 120,
      );
      const current = (visible ?? sections[0])?.dataset;
      const chapter = Number(current?.bibleChapter);
      const key = `${current?.bibleBook ?? ""}:${chapter}`;
      if (chapter && key !== active) {
        active = key;
        callbacks.current.onChapter(chapter, current?.bibleBook);
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            if (entry.target === end) callbacks.current.onPreload();
            else {
              const first = container.querySelector<HTMLElement>(
                "[data-bible-chapter]",
              );
              if (first?.dataset.bibleChapter)
                pending.current = {
                  chapter: first.dataset.bibleChapter,
                  book: first.dataset.bibleBook ?? "",
                  top: first.getBoundingClientRect().top,
                };
              callbacks.current.onPrevious();
            }
          }
      },
      { rootMargin: "800px 0px 1000px 0px" },
    );
    observer.observe(end);
    if (top.current) observer.observe(top.current);
    window.addEventListener("scroll", schedule, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [options.enabled, options.pageCount]);
  return { root, sentinel, top };
}
