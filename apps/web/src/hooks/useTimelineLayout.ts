import { useLayoutEffect, useRef } from 'react';
// FLIP moves surviving cards without remounting their media or losing focus.
export function useTimelineLayout(mode: string | undefined) {
  const root = useRef<HTMLDivElement>(null);
  const previous = useRef(new Map<string,DOMRect>());
  const previousMode = useRef(mode);
  useLayoutEffect(()=>{
    const element = root.current;
    if (!element) return;
    const cards = Array.from(element.querySelectorAll<HTMLElement>('[data-timeline-id]'));
    const next = new Map(cards.map(card=>[card.dataset.timelineId!,card.getBoundingClientRect()]));
    if (previousMode.current !== mode && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const card of cards.slice(0,30)) {
        const id = card.dataset.timelineId!;
        const before = previous.current.get(id), after = next.get(id);
        if (!before || !after || after.bottom<0 || after.top>innerHeight) continue;
        const x=before.left-after.left,y=before.top-after.top;
        if (Math.abs(x)+Math.abs(y)<2) continue;
        if (typeof card.animate !== 'function') continue;
        card.getAnimations().filter(animation => animation.id === 'timeline-flip').forEach(animation => animation.cancel());
        const animation = card.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'none'}],{duration:350,easing:'cubic-bezier(.22,1,.36,1)'});
        animation.id = 'timeline-flip';
      }
    }
    previous.current=next;
    previousMode.current=mode;
  });
  return root;
}
