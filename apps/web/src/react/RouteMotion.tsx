import { useEffect, useRef, type ReactNode } from 'react';

/** Animate pathname changes without remounting editors or reacting to search filters. */
export function RouteMotion({ pathname, children }: { pathname: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    const element = ref.current;
    if (!element || typeof element.animate !== 'function') return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches) return;
    const animation = element.animate(
      [{ opacity: 0.65, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: 250, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    const stop = () => { if (preference.matches) animation.cancel(); };
    preference.addEventListener('change', stop);
    return () => {
      animation.cancel();
      preference.removeEventListener('change', stop);
    };
  }, [pathname]);
  return <div ref={ref}>{children}</div>;
}
