import { createClientOnlyFn } from "@tanstack/react-start"
import { lazy } from "react";
import { TimelineHeader } from "../../web/src/features/timeline/components/TimelineHeader";
import { BrowserIsland } from "../../web/src/app/BrowserIsland";

const Timeline = lazy(createClientOnlyFn(() =>
  import("../../web/src/features/timeline/pages/Timeline").then((m) => ({
    default: m.Timeline,
  }))));

export function TimelineSsr() {
  return (
    <BrowserIsland
      fallback={
        <section aria-busy="true" className="mx-auto max-w-3xl space-y-4">
          <TimelineHeader />
          <div className="grid grid-cols-7 gap-2" aria-hidden="true">
            {Array.from({ length: 7 }, (_, i) => (
              <div
                key={i}
                className="h-14 rounded-xl bg-muted motion-safe:animate-pulse"
              />
            ))}
          </div>
          <div className="h-10 rounded-lg bg-muted" />
          <div className="space-y-3" aria-hidden="true">
            {Array.from({ length: 3 }, (_, i) => (
              <div
                key={i}
                className="h-32 rounded-2xl bg-muted motion-safe:animate-pulse"
              />
            ))}
          </div>
          <span className="sr-only">Carregando memórias</span>
        </section>
      }
    >
      <Timeline />
    </BrowserIsland>
  );
}
