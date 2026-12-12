import { useEffect, useRef, useState } from "react";

export function useNearViewport<T extends HTMLElement>(margin = "240px") {
  const ref = useRef<T>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return;
    const target = ref.current;
    if (!target || typeof IntersectionObserver === "undefined") {
      setReady(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setReady(true);
      },
      { rootMargin: margin },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [margin, ready]);
  return { ref, ready };
}
