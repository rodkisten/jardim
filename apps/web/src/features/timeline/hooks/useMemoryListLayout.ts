import { useLayoutEffect, useMemo, useState } from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useTimelineLayout } from "../../../hooks/useTimelineLayout";
import type { Memory } from "@rodkisten/jardim-contracts";
import { groupMemories } from "../../../utils/timeline";
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function useMemoryListLayout(
  memories: Memory[],
  mode: "editorial" | "compact" | "album" | undefined,
  loading: boolean,
  error: string | null,
) {
  const groups = useMemo(
    () => groupMemories(memories, zone, "day"),
    [memories],
  );
  const [margin, setMargin] = useState(0);
  const chunks = useMemo(
    () =>
      groups.flatMap((group) => {
        // Keep each day intact so activity stacks never cross virtual chunk boundaries.
        const size = Math.max(1, group.memories.length);
        return Array.from(
          { length: Math.ceil(group.memories.length / size) },
          (_, index) => ({
            group: {
              ...group,
              memories: group.memories.slice(index * size, (index + 1) * size),
            },
            full: group,
            first: index === 0,
            key: group.key + ":" + (group.memories[index * size]?.id ?? index),
          }),
        );
      }),
    [groups, mode],
  );
  // Rich cards and asynchronous embeds need natural document flow.
  const virtual =
    mode === "compact" && (groups.length > 12 || chunks.length > groups.length);
  const windowList = useWindowVirtualizer({
    count: chunks.length,
    enabled: virtual,
    estimateSize: (index) =>
      (chunks[index]?.first ? 128 : 28) +
      (chunks[index]?.group.memories.length ?? 1) *
        (mode === "compact" ? 64 : 140),
    getItemKey: (index) => chunks[index]?.key ?? index,
    overscan: 2,
    scrollMargin: margin,
    gap: 4,
  });
  useLayoutEffect(() => {
    if (virtual) windowList.measure();
  }, [mode, virtual, windowList]);
  const root = useTimelineLayout(mode, (id) => {
    if (!virtual) return false;
    const index = chunks.findIndex((chunk) =>
      chunk.group.memories.some((memory) => memory.id === id),
    );
    if (index < 0) return false;
    windowList.scrollToIndex(index, { align: "start", behavior: "auto" });
    return true;
  });
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () =>
      setMargin(element.getBoundingClientRect().top + window.scrollY);
    measure();
    const observer = new ResizeObserver(measure);
    if (element.parentElement) observer.observe(element.parentElement);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [root, loading, error, virtual]);
  const rendered = virtual
    ? windowList
        .getVirtualItems()
        .map((item) => ({ ...chunks[item.index]!, item }))
    : chunks.map((chunk) => ({ ...chunk, item: undefined }));
  return { root, virtual, windowList, rendered, margin };
}
