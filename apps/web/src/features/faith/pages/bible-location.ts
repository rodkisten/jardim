import { bookSlug } from "@rodkisten/jardim-contracts/bible-reference";
export {
  bookSlug,
  parseVerseRange,
} from "@rodkisten/jardim-contracts/bible-reference";

export function biblePath(
  book?: string,
  chapter?: number,
  verses?: string,
): string {
  return ["/fe/biblia", book && bookSlug(book), chapter, verses]
    .filter(Boolean)
    .join("/");
}
