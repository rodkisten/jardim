import type { ActivityPageData, Overview, Source } from "./types";

async function readActivity<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      response.status === 401
        ? "Sua sessão expirou. Entre novamente no Jardim."
        : "Não foi possível carregar as capturas (HTTP " +
            response.status +
            ").",
    );
  }
  return response.json() as Promise<T>;
}

export const fetchActivityOverview = () =>
  readActivity<Overview>("/v2/activity/overview");

export async function fetchActivityArchive(
  filters: { q?: string; source?: Source; product?: string },
  cursor = "",
) {
  const search = new URLSearchParams({ limit: "50" });
  if (filters.q) search.set("q", filters.q);
  if (filters.source) search.set("source", filters.source);
  if (filters.product) search.set("product", filters.product);
  if (cursor) search.set("before", cursor);
  const page = await readActivity<ActivityPageData>("/v2/activity?" + search.toString());
  await prepareActivityAssets(page);
  return page;
}

/** Decode the first visible batch before publishing it to the query cache. */
async function prepareActivityAssets(page: ActivityPageData) {
  if (typeof Image === "undefined") return;
  const urls = new Set<string>();
  for (const item of page.items.slice(0, 8)) {
    for (const [asset, presets] of [
      [item.preview?.imageAsset, ["preview"]],
      [item.preview?.iconAsset, ["favicon", "ambient"]],
    ] as const) {
      if (!asset || !/^\/v2\/preview-assets\/[a-f0-9]{64}$/.test(asset)) continue;
      for (const preset of presets) urls.add(asset + "?preset=" + preset);
    }
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.allSettled([...urls].map(async (url) => {
        const image = new Image();
        image.decoding = "async";
        image.src = url;
        await image.decode();
      })),
      new Promise<void>((resolve) => { timer = setTimeout(resolve, 1500); }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
