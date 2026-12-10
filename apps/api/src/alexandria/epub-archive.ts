export type ArchiveEntry = {
  path: string;
  size: number;
  open(): Promise<ReadableStream<Uint8Array>>;
};

const MAX_ENTRY = 8 * 1024 * 1024;
const MAX_TOTAL = 32 * 1024 * 1024;
const MAX_ENTRIES = 2048;

/** Bound archive reads using actual decoded bytes, not just ZIP metadata. */
export function createEpubArchive(entries: readonly ArchiveEntry[]) {
  if (entries.length > MAX_ENTRIES) throw new Error('Too many EPUB entries');
  const index = new Map<string, ArchiveEntry>();
  let declared = 0;
  let consumed = 0;
  for (const entry of entries) {
    if (!Number.isSafeInteger(entry.size) || entry.size < 0 || entry.size > MAX_ENTRY) {
      throw new Error('Invalid EPUB entry size');
    }
    if (!entry.path || entry.path.startsWith('/') || entry.path.includes('\\') ||
      entry.path.includes(':') || entry.path.includes('\0') ||
      entry.path.split('/').some(part => part === '..' || part === '.') || index.has(entry.path)) {
      throw new Error('Invalid or duplicate EPUB entry');
    }
    declared += entry.size;
    if (declared > MAX_TOTAL) throw new Error('EPUB exceeds expanded size limit');
    index.set(entry.path, entry);
  }
  return {
    async readText(path: string): Promise<string> {
      const entry = index.get(path);
      if (!entry) throw new Error('Missing EPUB entry: ' + path);
      const reader = (await entry.open()).getReader();
      const decoder = new TextDecoder('utf-8', { fatal: true });
      let size = 0;
      let result = '';
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          consumed += chunk.value.byteLength;
          if (size > entry.size || size > MAX_ENTRY || consumed > MAX_TOTAL) {
            throw new Error('EPUB expanded size limit exceeded');
          }
          result += decoder.decode(chunk.value, { stream: true });
        }
        if (size !== entry.size) throw new Error('EPUB entry size mismatch');
        return result + decoder.decode();
      } finally {
        try { await reader.cancel(); } finally { reader.releaseLock(); }
      }
    },
  };
}
