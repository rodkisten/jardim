import { routeMotionProfile } from './motion-profile';
import { useEffect, useRef, type ReactNode } from 'react';

/** Animate pathname changes without remounting editors or reacting to search filters. */
export function RouteMotion({ pathname, children }: { pathname: string; children: ReactNode }) {
  const profile = routeMotionProfile(pathname);
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    const element = ref.current;
    if (!element || typeof element.animate !== 'function') return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (
      preference.matches ||
      (typeof CSS !== 'undefined' &&
        CSS.supports('selector(:active-view-transition)') &&
        document.documentElement.matches(':active-view-transition'))
    )
      return;
    const tokens = getComputedStyle(element);
    const distance = Number.parseFloat(tokens.getPropertyValue('--j-route-distance')) || 8;
    const duration = Number.parseFloat(tokens.getPropertyValue('--j-route-duration')) || 250;
    const animation = element.animate(
      [
        { opacity: 0.65, transform: `translateY(${distance}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration, easing: tokens.getPropertyValue('--j-motion-ease').trim() || 'ease-out' },
    );
    const stop = () => {
      if (preference.matches) animation.cancel();
    };
    preference.addEventListener('change', stop);
    return () => {
      animation.cancel();
      preference.removeEventListener('change', stop);
    };
  }, [pathname]);
  return (
    <div ref={ref} className="jardim-route-motion" data-motion-profile={profile}>
      {children}
    </div>
  );
}
