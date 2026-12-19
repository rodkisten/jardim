import { libraryDestination } from "../lib/library-destination";
import { Link } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { SearchHighlight } from "../../../components/SearchHighlight";
import type { LibrarySearchHit } from "../../../utils/use-cloud-ocr-search";

export function LibrarySearchResults({
  hits,
  query,
}: {
  hits: LibrarySearchHit[];
  query: string;
}) {
  return (
    <>
      {(["alexandria", "bible"] as const).map((source) => {
        const items = hits.filter((hit) => hit.source === source);
        const label = source === "bible" ? "Bíblia" : "Alexandria";
        if (!items.length) return null;
        return (
          <section key={source} className="space-y-2" aria-label={label}>
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <BookOpen className="size-4" /> {label}
            </h2>
            {items.map((hit) => (
              <Link
                key={hit.editionId + ":" + hit.unitId}
                {...libraryDestination(hit)}
                className="block space-y-1 rounded-xl border border-border p-3"
              >
                <span className="block text-sm font-medium">
                  <SearchHighlight text={hit.title} query={query} />
                </span>
                <span className="block text-xs text-primary">
                  {hit.reference}
                </span>
                <p className="text-sm text-muted-foreground">
                  <SearchHighlight text={hit.snippet} query={query} />
                </p>
              </Link>
            ))}
          </section>
        );
      })}
    </>
  );
}
