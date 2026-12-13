export type MediaPlacement = {
  caption?: string;
  widthPercent?: number;
  align?: "left" | "center" | "right";
  size?: "small" | "medium" | "full";
};
export function mediaWidth(value: unknown): number | undefined {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 20 &&
    value <= 100
    ? Math.round(value)
    : undefined;
}
export function resizeMediaWidth(
  start: number,
  delta: number,
  available: number,
): number {
  if (!Number.isFinite(available) || available <= 0) return 100;
  return Math.max(
    20,
    Math.min(100, Math.round(((start + delta) / available) * 100)),
  );
}
const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const markerRegex = new RegExp(
  "^!\\[[^\\]\\r\\n]*\\]\\(jardim-media:(" + uuid + ")(?:\\?([^)]*))?\\)$",
  "i",
);

export function mediaMarker(id: string, placement: MediaPlacement = {}) {
  const query = new URLSearchParams();
  if (placement.align && placement.align !== "center")
    query.set("align", placement.align);
  if (placement.size && placement.size !== "full")
    query.set("size", placement.size);
  const width = mediaWidth(placement.widthPercent);
  if (width !== undefined) query.set("width", String(width));
  if (placement.caption) query.set("caption", placement.caption.slice(0, 500));
  const suffix = query.toString();
  return "![Anexo](jardim-media:" + id + (suffix ? "?" + suffix : "") + ")";
}
export function mediaMarkerId(line: string) {
  return markerRegex.exec(line.trim())?.[1];
}
export function mediaMarkerPlacement(line: string): MediaPlacement {
  const query = markerRegex.exec(line.trim())?.[2];
  if (!query) return {};
  const search = new URLSearchParams(query);
  const align = search.get("align");
  const size = search.get("size");
  return {
    ...(search.has("caption")
      ? { caption: (search.get("caption") ?? "").slice(0, 500) }
      : {}),
    ...(search.has("width") &&
    mediaWidth(Number(search.get("width"))) !== undefined
      ? { widthPercent: mediaWidth(Number(search.get("width"))) }
      : {}),
    align: align === "left" || align === "right" ? align : "center",
    size: size === "small" || size === "medium" ? size : "full",
  };
}
