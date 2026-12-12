/** Decode source HTML without silently replacing malformed bytes. */
export function decodeSourceHtml(
  bytes: Uint8Array,
  contentType: string | null,
): string {
  const prefix = new TextDecoder("windows-1252").decode(
    bytes.subarray(0, 1024),
  );
  const header = contentType?.match(/charset\s*=\s*["']?([^;"'\s]+)/i)?.[1];
  const meta = prefix.match(
    /<meta\b[^>]*\bcharset\s*=\s*["']?([^;"'\s/>]+)/i,
  )?.[1];
  const bom =
    bytes[0] === 255 && bytes[1] === 254
      ? "utf-16le"
      : bytes[0] === 254 && bytes[1] === 255
        ? "utf-16be"
        : bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191
          ? "utf-8"
          : undefined;
  return new TextDecoder(bom ?? header ?? meta ?? "utf-8", {
    fatal: true,
  }).decode(bytes);
}
