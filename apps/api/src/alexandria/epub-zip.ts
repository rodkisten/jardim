import { createEpubArchive, type ArchiveEntry } from "./epub-archive";

/** Read bounded, single-disk ZIP32 archives using native streaming DEFLATE. */
export function openEpubZip(bytes: Uint8Array) {
  if (bytes.length < 22 || bytes.length > 32 * 1024 * 1024)
    throw new Error("Invalid ZIP size");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (offset: number) => view.getUint16(offset, true);
  const u32 = (offset: number) => view.getUint32(offset, true);
  let end = bytes.length - 22;
  while (end >= Math.max(0, bytes.length - 65557)) {
    if (u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length)
      break;
    end--;
  }
  if (end < Math.max(0, bytes.length - 65557) || u16(end + 4) || u16(end + 6))
    throw new Error("Invalid ZIP directory");
  const count = u16(end + 10);
  const start = u32(end + 16);
  if (count > 2048 || count !== u16(end + 8) || start + u32(end + 12) !== end)
    throw new Error("Unsupported ZIP directory");
  const entries: ArchiveEntry[] = [];
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let cursor = start;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || u32(cursor) !== 0x02014b50)
      throw new Error("Invalid ZIP entry");
    const flags = u16(cursor + 8);
    const method = u16(cursor + 10);
    const compressed = u32(cursor + 20);
    const size = u32(cursor + 24);
    const nameLength = u16(cursor + 28);
    const next = cursor + 46 + nameLength + u16(cursor + 30) + u16(cursor + 32);
    const local = u32(cursor + 42);
    if (
      next > end ||
      local + 30 > start ||
      flags & 1 ||
      u16(cursor + 34) ||
      ![0, 8].includes(method)
    )
      throw new Error("Unsupported ZIP entry");
    const path = decoder.decode(
      bytes.subarray(cursor + 46, cursor + 46 + nameLength),
    );
    if (
      u32(local) !== 0x04034b50 ||
      u16(local + 8) !== method ||
      u16(local + 6) !== flags
    )
      throw new Error("Invalid ZIP local header");
    const localNameLength = u16(local + 26);
    const data = local + 30 + localNameLength + u16(local + 28);
    if (
      data + compressed > start ||
      decoder.decode(
        bytes.subarray(local + 30, local + 30 + localNameLength),
      ) !== path
    )
      throw new Error("Invalid ZIP entry bounds");
    if (method === 0 && compressed !== size)
      throw new Error("Invalid stored ZIP entry");
    if (!path.endsWith("/"))
      entries.push({
        path,
        size,
        async open() {
          const stream = new Blob([
            bytes.slice(data, data + compressed),
          ]).stream();
          return method === 0
            ? stream
            : stream.pipeThrough(new DecompressionStream("deflate-raw"));
        },
      });
    cursor = next;
  }
  if (cursor !== end) throw new Error("Invalid ZIP directory length");
  return createEpubArchive(entries);
}
