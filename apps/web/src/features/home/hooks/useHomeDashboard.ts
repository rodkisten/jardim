import { useLayoutEditing } from "../../../hooks/useLayoutEditing";
import { useModules } from "../../../hooks/useModules";
import { useTimelineActivities } from "../../timeline/hooks/useTimelineActivities";
import {
  activityMemory,
  activityMemoryMap,
} from "../../activity/lib/activity-memory";
import { useState } from "react";
import { localDay } from "../../../utils/timeline";
import { useMemories } from "../../../hooks/useMemories";
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export function useHomeDashboard() {
  const state = useMemories();
  const { modules, widgets, order, sizes } = useModules();
  const activity = useTimelineActivities(
    widgets.daily || widgets.recent ? "all" : "none",
  );
  const activities = activityMemoryMap(activity.items);
  const feed = [...state.memories, ...activity.items.map(activityMemory)].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const now = new Date();
  const today = localDay(now, zone);
  const [selected, setSelected] = useState(today);
  const editing = useLayoutEditing();
  const [layoutError, setLayoutError] = useState("");
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now);
    date.setDate(now.getDate() + i - 6);
    return { date, key: localDay(date, zone) };
  });
  const current = feed.filter((m) => localDay(m.createdAt, zone) === selected);
  const monthly = state.memories.filter(
    (m) => localDay(m.createdAt, zone).slice(0, 7) === today.slice(0, 7),
  );
  const cultural = state.memories
    .filter((m) => m.tags.includes("cultura") || m.tags.includes("spotify"))
    .slice(0, 3);
  const fragments = state.memories
    .filter((m) => m.tags.includes("herbário"))
    .slice(0, 2);
  return {
    state,
    feed,
    activities,
    activity,
    modules,
    widgets,
    order,
    sizes,
    now,
    today,
    selected,
    setSelected,
    editing,
    layoutError,
    setLayoutError,
    days,
    current,
    monthly,
    cultural,
    fragments,
  };
}
