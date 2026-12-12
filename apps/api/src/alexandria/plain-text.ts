import { normalizeBlocks } from "./normalize";

/** Parse plain text using blank lines as paragraph boundaries. */
export function parsePlainText(text: string) {
  return normalizeBlocks(
    text
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n")
      .split(/\n[\t ]*\n+/)
      .map((paragraph) => ({ text: paragraph })),
  );
}
