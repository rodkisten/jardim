import { useLayoutEffect, useRef } from 'react';

type Anchor = { id: string; top: number };
const visible = (rect: DOMRect) => rect.bottom > 96 && rect.top < window.innerHeight;

// Capture only viewport geometry, coalescing scroll and resize events into one frame.
export function useTimelineLayout(mode: string | undefined, reveal: (id: string) => boolean) {
  const root = useRef<HTMLDivElement>(null);
  const previous = useRef(new Map<string, DOMRect>());
  const previousMode = useRef(mode);
  const anchor = useRef<Anchor | null>(null);
  const pending = useRef<Anchor | null>(null);
  const animations = useRef(new Set<Animation>());
  const schedule = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    let frame = 0;
    const capture = () => {
      frame = 0;
      if (pending.current || animations.current.size) return;
      const next = new Map<string, DOMRect>();
      for (const card of root.current?.querySelectorAll<HTMLElement>('[data-timeline-id]') ?? []) {
        const rect = card.getBoundingClientRect();
        if (visible(rect) && card.dataset.timelineId) next.set(card.dataset.timelineId, rect);
      }
      previous.current = next;
      const first = next.entries().next().value;
      anchor.current = first ? { id: first[0], top: first[1].top } : null;
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(capture); };
    schedule.current = queue;
    const cancel = () => { pending.current = null; queue(); };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue, { passive: true });
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('touchstart', cancel, { passive: true });
    window.addEventListener('keydown', cancel);
    queue();
    return () => {
      cancelAnimationFrame(frame);
      schedule.current = () => {};
      for (const animation of animations.current) animation.cancel();
      animations.current.clear();
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
      window.removeEventListener('keydown', cancel);
    };
  }, []);
  useLayoutEffect(() => {
    const changed = previousMode.current !== mode;
    if (changed) {
      previousMode.current = mode;
      pending.current = anchor.current;
      for (const animation of animations.current) animation.cancel();
      animations.current.clear();
    }
    if (!root.current) return;
    if (!changed && !pending.current) { schedule.current(); return; }
    const cards = Array.from(root.current.querySelectorAll<HTMLElement>('[data-timeline-id]'));
    if (pending.current) {
      const saved = pending.current;
      const card = cards.find(item => item.dataset.timelineId === saved.id);
      if (card) {
        const delta = card.getBoundingClientRect().top - saved.top;
        if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
        pending.current = null;
      } else if (changed && !reveal(saved.id)) pending.current = null;
    }
    if (changed && !pending.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Batch all reads before starting animations; limit work to surviving visible cards.
      const moves = cards.flatMap(card => {
        const before = previous.current.get(card.dataset.timelineId!);
        if (!before) return [];
        const after = card.getBoundingClientRect();
        if (!visible(after)) return [];
        const x = before.left - after.left, y = before.top - after.top;
        return Math.abs(x) + Math.abs(y) >= 2 ? [{ card, x, y }] : [];
      }).slice(0, 30);
      for (const { card, x, y } of moves) {
        if (typeof card.animate !== 'function') continue;
        const animation = card.animate([{ transform: 'translate(' + x + 'px,' + y + 'px)' }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.22,1,.36,1)' });
        animations.current.add(animation);
        const done = () => { animations.current.delete(animation); schedule.current(); };
        animation.finished.then(done, done);
      }
    }
    schedule.current();
  });
  useLayoutEffect(() => {
    const timer = setTimeout(() => { pending.current = null; schedule.current(); }, 500);
    return () => clearTimeout(timer);
  }, [mode]);
  return root;
}
