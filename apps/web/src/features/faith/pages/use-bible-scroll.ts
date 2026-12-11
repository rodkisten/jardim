import { useEffect, useRef } from 'react';

export function useBibleScroll(options: {
  enabled: boolean;
  onChapter: (chapter: number) => void;
  onPreload: () => void;
  pageCount: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const callbacks = useRef(options);
  useEffect(() => { callbacks.current = options; }, [options]);
  useEffect(() => {
    if (!options.enabled || !root.current || !sentinel.current) return;
    const container = root.current;
    const end = sentinel.current;
    let frame = 0;
    let active = 0;
    const update = () => {
      frame = 0;
      const sections = Array.from(container.querySelectorAll<HTMLElement>('[data-bible-chapter]'));
      const visible = sections.findLast(section => section.getBoundingClientRect().top <= 120);
      const chapter = Number((visible ?? sections[0])?.dataset.bibleChapter);
      if (chapter && chapter !== active) {
        active = chapter;
        callbacks.current.onChapter(chapter);
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) callbacks.current.onPreload();
    }, { rootMargin: '0px 0px 1000px 0px' });
    observer.observe(end);
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, [options.enabled, options.pageCount]);
  return { root, sentinel };
}
