import { resolveBibleReference } from "@rodkisten/jardim-contracts/bible-reference";
import { biblePath } from "./bible-location";

export function parseBibleReference(input: string, available: string[]) {
  const reference = resolveBibleReference(input, available);
  if (reference)
    return biblePath(reference.book, reference.chapter, reference.verses);
}
