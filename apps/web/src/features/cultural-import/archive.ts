import { isNetflixHistory, isSpotifyHistory } from "./parsers";

const MAX_ENTRY = 64 * 1024 * 1024;
const MAX_TOTAL = 256 * 1024 * 1024;
const MAX_DIRECTORY = 16 * 1024 * 1024;
type Entry = {
  path: string;
  method: number;
  flags: number;
  compressed: number;
  size: number;
  offset: number;
};

export async function inspectArchive(file: Blob): Promise<Entry[]> {
  const tail = await file.slice(Math.max(0, file.size - 65557)).arrayBuffer();
  const view = new DataView(tail);
  let end = view.byteLength - 22;
  while (
    end >= 0 &&
    (view.getUint32(end, true) !== 0x06054b50 ||
      end + 22 + view.getUint16(end + 20, true) !== view.byteLength)
  )
    end--;
  if (end < 0) throw new Error("Invalid ZIP directory");
  const count = view.getUint16(end + 10, true);
  const length = view.getUint32(end + 12, true);
  const offset = view.getUint32(end + 16, true);
  if (
    view.getUint16(end + 4, true) ||
    view.getUint16(end + 6, true) ||
    count === 65535 ||
    length > MAX_DIRECTORY ||
    offset + length > file.size
  )
    throw new Error("Unsupported ZIP directory");
  const directory = new DataView(
    await file.slice(offset, offset + length).arrayBuffer(),
  );
  const entries: Entry[] = [];
  let cursor = 0;
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (
      cursor + 46 > length ||
      directory.getUint32(cursor, true) !== 0x02014b50
    )
      throw new Error("Invalid ZIP entry");
    const nameLength = directory.getUint16(cursor + 28, true);
    const next =
      cursor +
      46 +
      nameLength +
      directory.getUint16(cursor + 30, true) +
      directory.getUint16(cursor + 32, true);
    if (next > length) throw new Error("Invalid ZIP entry length");
    const path = new TextDecoder().decode(
      new Uint8Array(directory.buffer, cursor + 46, nameLength),
    );
    if (isSpotifyHistory(path) || isNetflixHistory(path)) {
      const entry = {
        path,
        flags: directory.getUint16(cursor + 8, true),
        method: directory.getUint16(cursor + 10, true),
        compressed: directory.getUint32(cursor + 20, true),
        size: directory.getUint32(cursor + 24, true),
        offset: directory.getUint32(cursor + 42, true),
      };
      total += entry.size;
      if (
        entry.flags & 1 ||
        ![0, 8].includes(entry.method) ||
        entry.size > MAX_ENTRY ||
        entry.compressed > MAX_ENTRY ||
        total > MAX_TOTAL
      )
        throw new Error("Unsupported or oversized history entry");
      entries.push(entry);
    }
    cursor = next;
  }
  return entries;
}

export async function extractEntry(file: Blob, entry: Entry): Promise<Blob> {
  const header = new DataView(
    await file.slice(entry.offset, entry.offset + 30).arrayBuffer(),
  );
  if (header.byteLength !== 30 || header.getUint32(0, true) !== 0x04034b50)
    throw new Error("Invalid ZIP local header");
  const start =
    entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  if (start + entry.compressed > file.size)
    throw new Error("Truncated ZIP entry");
  const compressed = file.slice(start, start + entry.compressed);
  if (entry.method === 0) {
    if (compressed.size !== entry.size) throw new Error("ZIP size mismatch");
    return compressed;
  }
  const reader = compressed
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
    .getReader();
  const chunks: BlobPart[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > entry.size || size > MAX_ENTRY)
        throw new Error("ZIP expansion limit exceeded");
      chunks.push(new Uint8Array(value));
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
  if (size !== entry.size) throw new Error("ZIP size mismatch");
  return new Blob(chunks);
}
