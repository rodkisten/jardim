import type { Memory } from "@rodkisten/jardim-contracts";
import { extractLinks } from "./link-preview";

export function githubStackKey(memory: Memory): string | undefined {
  if (!memory.tags.some((tag) => tag.toLowerCase() === "github"))
    return undefined;
  const repositories = new Set<string>();
  for (const href of extractLinks(memory.body)) {
    try {
      const url = new URL(href);
      if (url.hostname !== "github.com") continue;
      const [owner, repo] = url.pathname.split("/").filter(Boolean);
      if (
        !owner ||
        !repo ||
        ["settings", "orgs", "topics", "marketplace", "users"].includes(owner)
      )
        continue;
      repositories.add(owner.toLowerCase() + "/" + repo.toLowerCase());
    } catch {
      continue;
    }
  }
  return repositories.size === 1 ? "github:" + [...repositories][0] : undefined;
}
