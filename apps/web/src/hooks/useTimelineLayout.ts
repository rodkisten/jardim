import { useLayoutEffect, useRef } from 'react';
// FLIP moves surviving cards without remounting their media or losing focus.
export function useTimelineLayout(mode: string | undefined, reveal: (id:string)=>boolean) {
  const root = useRef<HTMLDivElement>(null);
  const previous = useRef(new Map<string,DOMRect>());
  const previousMode = useRef(mode);
  const anchor = useRef<{id:string;top:number}|null>(null);
  const pending = useRef<{id:string;top:number}|null>(null);
  useLayoutEffect(()=>{
    const capture=()=>{
      if(pending.current)return;
      const cards=Array.from(root.current?.querySelectorAll<HTMLElement>('[data-timeline-id]')??[]);
      const visible=cards.find(card=>{const rect=card.getBoundingClientRect();return rect.bottom>96 && rect.top<window.innerHeight;});
      anchor.current=visible?.dataset.timelineId?{id:visible.dataset.timelineId,top:visible.getBoundingClientRect().top}:null;
    };
    capture();
    window.addEventListener('scroll',capture,{passive:true});
    const cancel=()=>{pending.current=null;capture();};
    window.addEventListener('wheel',cancel,{passive:true});
    window.addEventListener('touchstart',cancel,{passive:true});
    window.addEventListener('keydown',cancel);
    return ()=>{window.removeEventListener('scroll',capture);window.removeEventListener('wheel',cancel);window.removeEventListener('touchstart',cancel);window.removeEventListener('keydown',cancel);};
  },[]);
  useLayoutEffect(()=>{
    const element = root.current;
    if (!element) return;
    const cards = Array.from(element.querySelectorAll<HTMLElement>('[data-timeline-id]'));
    const changed=previousMode.current!==mode;
    if(changed)pending.current=anchor.current;
    if(pending.current){
      const saved=pending.current;
      const card=cards.find(item=>item.dataset.timelineId===saved.id);
      if(card){
        const delta=card.getBoundingClientRect().top-saved.top;
        if(Math.abs(delta)>1)window.scrollBy({top:delta,behavior:'instant'});
        pending.current=null;
      } else if(changed){
        if(!reveal(saved.id))pending.current=null;
      }
    }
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
  useLayoutEffect(()=>{
    const timer=setTimeout(()=>{pending.current=null;},500);
    return ()=>clearTimeout(timer);
  },[mode]);
  return root;
}
