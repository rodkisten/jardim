import { useEffect, useRef, useState } from "react";
import { reportDuration, type Operation } from "./performance";

export function useMountTiming(operation: Operation, ready: boolean) {
  const [start] = useState(() => performance.now());
  const reported = useRef(false);

  useEffect(() => {
    if (!ready || reported.current) return;
    const frame = requestAnimationFrame(() => {
      if (reported.current) return;
      reported.current = true;
      reportDuration(operation, start);
    });
    return () => cancelAnimationFrame(frame);
  }, [operation, ready, start]);
}
