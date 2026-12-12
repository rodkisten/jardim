import { useEffect, useRef, type ComponentProps } from "react";
import { cn } from "cn";
import "./timeline-presence.css";

export function TimelineMotion({ className, ...props }: ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          element.dataset.presence = "visible";
          observer.unobserve(element);
        } else {
          element.dataset.presence = "outside";
        }
      },
      { threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      {...props}
      ref={ref}
      className={cn("jardim-timeline-presence", className)}
    />
  );
}
