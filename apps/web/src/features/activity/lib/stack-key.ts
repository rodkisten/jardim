import { culturalLink } from "../../../utils/cultural-link";
import type { ActivityRecord } from "./types";

export function githubRepository(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.replace(/^www\./, "") !== "github.com")
      return undefined;
    const [owner, repo] = parsed.pathname.split("/").filter(Boolean);
    if (!owner || !repo) return undefined;
    if (
      [
        "settings",
        "orgs",
        "topics",
        "marketplace",
        "users",
        "search",
        "login",
        "notifications",
        "explore",
      ].includes(owner.toLowerCase())
    )
      return undefined;
    return (owner + "/" + repo).toLowerCase();
  } catch {
    return undefined;
  }
}

export function activityStackKey(item: ActivityRecord): string | undefined {
  if (!item.url) return undefined;
  const repository = githubRepository(item.url);
  if (item.product.toLowerCase() === "youtube") {
    const video = culturalLink(item.url);
    return video?.provider === "YouTube" ? video.href : undefined;
  }
  if (repository) return "github:" + repository;
  const media = culturalLink(item.url);
  if (media) return media.href;
  try {
    const url = new URL(item.url);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    return "site:" + url.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return undefined;
  }
}
