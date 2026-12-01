import { useEffect, useState } from 'react';

// Keep actions available at rest, on upward scroll and for keyboard users.
export function useScrollActions(pathname: string) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    setHidden(false);
    let last = window.scrollY;
    let frame = 0;
    let idle: ReturnType<typeof setTimeout>;
    const scroll = () => {
      clearTimeout(idle);
      idle = setTimeout(() => setHidden(false), 700);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const next = Math.max(0, window.scrollY);
        if (next < 80 || next < last - 6) setHidden(false);
        else if (next > last + 6) setHidden(true);
        if (Math.abs(next - last) > 6 || next < 80) last = next;
      });
    };
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', scroll);
      cancelAnimationFrame(frame);
      clearTimeout(idle);
    };
  }, [pathname]);
  return hidden;
}
