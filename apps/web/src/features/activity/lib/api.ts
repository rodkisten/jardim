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

export function fetchActivityArchive(
  filters: { q?: string; source?: Source; product?: string },
  cursor = "",
) {
  const search = new URLSearchParams({ limit: "50" });
  if (filters.q) search.set("q", filters.q);
  if (filters.source) search.set("source", filters.source);
  if (filters.product) search.set("product", filters.product);
  if (cursor) search.set("before", cursor);
  return readActivity<ActivityPageData>("/v2/activity?" + search.toString());
}
