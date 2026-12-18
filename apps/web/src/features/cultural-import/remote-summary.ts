import { z } from "zod";

const summary = z.object({
  spotify: z.number().int().nonnegative(),
  netflix: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
}).refine(value => value.total === value.spotify + value.netflix);

export async function fetchCulturalSummary(signal?: AbortSignal) {
  const response = await fetch("/v2/cultural-import?summary=1", {
    credentials: "same-origin",
    cache: "no-store",
    signal: signal ?? AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error("Cultural summary unavailable");
  return summary.parse(await response.json());
}
