import { useEffect, useState } from "react";

// Accumulate directional travel instead of reacting to individual scroll events.
export function useScrollActions(pathname: string) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    setHidden(false);
    let last = Math.max(0, window.scrollY);
    let travel = 0;
    let frame = 0;
    const scroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const next = Math.max(0, window.scrollY);
        const delta = next - last;
        last = next;
        if (next < 80) { travel = 0; setHidden(false); return; }
        if (!delta) return;
        travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
        if (travel >= 28) { setHidden(true); travel = 0; }
        else if (travel <= -18) { setHidden(false); travel = 0; }
      });
    };
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", scroll);
      cancelAnimationFrame(frame);
    };
  }, [pathname]);
  return hidden;
}
