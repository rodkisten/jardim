import type { ActivityRecord } from "./types";

export function activityMemory(item: ActivityRecord) {
  return {
    id: "activity:" + item.id,
    title: item.detail,
    body: item.detail + "\n" + item.url,
    createdAt: item.observedAt,
    tags: [item.source === "youtube_history" ? "youtube" : "google"],
  };
}

export function activityMemoryMap(items: readonly ActivityRecord[]) {
  return new Map(items.map((item) => ["activity:" + item.id, item]));
}
