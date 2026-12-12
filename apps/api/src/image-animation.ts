export function isAnimatedWebp(bytes: Uint8Array) {
  if (
    bytes.length < 12 ||
    String.fromCharCode(...bytes.slice(0, 4)) !== "RIFF" ||
    String.fromCharCode(...bytes.slice(8, 12)) !== "WEBP"
  )
    return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const tag = String.fromCharCode(...bytes.slice(offset, offset + 4)),
      size = view.getUint32(offset + 4, true);
    if (
      tag === "ANIM" ||
      tag === "ANMF" ||
      (tag === "VP8X" &&
        size > 0 &&
        offset + 8 < bytes.length &&
        (bytes[offset + 8] & 2) !== 0)
    )
      return true;
    offset += 8 + size + (size % 2);
  }
  return false;
}

export function isAnimatedPng(bytes: Uint8Array) {
  if (bytes.length < 8) return true;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    if (length > bytes.length - offset - 12) return true;
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (type === "acTL") return true;
    if (type === "IDAT" || type === "IEND") return false;
    offset += length + 12;
  }
  return true;
}
