import type { MediaBatchResult } from "@rodkisten/jardim-capture";

export type Source =
  | "google_my_activity"
  | "youtube_history"
  | "imdb"
  | "netflix";
export type ActivityRecord = {
  id: string;
  source: Source;
  product: string;
  detail: string;
  observedAt: string;
  receivedAt: string;
  url: string;
  device: string | null;
  preview?: { title: string; description: string; host: string; imageAsset?: string; iconAsset?: string };
  mediaMetadata?: MediaBatchResult["records"][number]["metadata"];
};
export type CaptureLog = {
  id: string;
  eventId: string;
  activityId: string;
  status: "accepted" | "duplicate";
  source: Source;
  receivedAt: string;
  device: string | null;
  product: string | null;
  detail: string | null;
};
export type Overview = {
  total: number;
  last24Hours: number;
  duplicatesLogged: number;
  lastSync: string | null;
  last7Days: { day: string; count: number }[];
  logs: CaptureLog[];
  products: { product: string; count: number }[];
};
export type ActivityPageData = {
  items: ActivityRecord[];
  nextCursor: string | null;
};
