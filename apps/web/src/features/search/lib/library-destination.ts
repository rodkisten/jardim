import { bookSlug } from "../../faith/pages/bible-location";
import type { LibrarySearchHit } from "../../../utils/use-cloud-ocr-search";

export function libraryDestination(hit: LibrarySearchHit) {
  if (hit.source === "bible" && hit.bible)
    return {
      to: "/fe/biblia/$book/$chapter/$verses" as const,
      params: {
        book: bookSlug(hit.bible.book),
        chapter: String(hit.bible.chapter),
        verses: String(hit.bible.verse),
      },
      search: { edition: hit.editionId },
    };
  return {
    to: "/faith" as const,
    search: { view: "library", work: hit.editionId, ordinal: hit.ordinal },
  };
}
