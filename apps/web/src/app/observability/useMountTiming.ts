import { useEffect, useRef } from "react";
import { reportDuration } from "./performance";

export function useMountTiming(
  operation: "timeline.render" | "garden.mount",
  ready: boolean,
) {
  const start = useRef<number | null>(null);
  const reported = useRef(false);
  if (start.current === null) start.current = performance.now();
  useEffect(() => {
    if (!ready || reported.current) return;
    const frame = requestAnimationFrame(() => {
      if (reported.current || start.current === null) return;
      reported.current = true;
      reportDuration(operation, start.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [operation, ready]);
}
