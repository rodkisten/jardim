import { useEffect, useRef, type ReactNode } from "react";
import { routeMotionProfile } from "./motion-profile";

interface RouteMotionProps {
  pathname: string;
  children: ReactNode;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function isViewTransitionActive(): boolean {
  return (
    typeof CSS !== "undefined" &&
    CSS.supports("selector(:active-view-transition)") &&
    document.documentElement.matches(":active-view-transition")
  );
}

function getRouteMotionTokens(element: HTMLElement) {
  const styles = getComputedStyle(element);
  return {
    distance:
      Number.parseFloat(styles.getPropertyValue("--j-route-distance")) || 8,
    duration:
      Number.parseFloat(styles.getPropertyValue("--j-route-duration")) || 250,
    easing:
      styles.getPropertyValue("--j-motion-ease").trim() ||
      "cubic-bezier(0.22, 1, 0.36, 1)",
  };
}

/** Animate pathname changes without remounting editors or reacting to search filters. */
export function RouteMotion({ pathname, children }: RouteMotionProps) {
  const profile = routeMotionProfile(pathname);
  const containerRef = useRef<HTMLDivElement>(null);
  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;

    const element = containerRef.current;
    if (!element || typeof element.animate !== "function") return;

    const motionQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    if (motionQuery.matches || isViewTransitionActive()) return;

    const { distance, duration, easing } = getRouteMotionTokens(element);

    const animation = element.animate(
      [
        { opacity: 0.65, translate: `0 ${distance}px` },
        { opacity: 1, translate: "none" },
      ],
      { duration, easing },
    );

    const handleMotionPreferenceChange = (event: MediaQueryListEvent) => {
      if (event.matches) animation.cancel();
    };

    motionQuery.addEventListener("change", handleMotionPreferenceChange);

    return () => {
      animation.cancel();
      motionQuery.removeEventListener("change", handleMotionPreferenceChange);
    };
  }, [pathname]);

  return (
    <div
      ref={containerRef}
      className="jardim-route-motion"
      data-motion-profile={profile}
    >
      {children}
    </div>
  );
}
