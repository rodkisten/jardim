import { openEpubZip } from './epub-zip';
import { readEpubPackage } from './epub-package';
import { parseHtml } from './html';
import { type ReadingUnit } from './normalize';

export const EPUB_PARSER_VERSION = 'epub-v2';

/** Preserve spine order and assign globally stable reading ordinals. */
export async function parseEpub(bytes: Uint8Array): Promise<ReadingUnit[]> {
  const archive = openEpubZip(bytes);
  const chapters = await readEpubPackage(archive);
  const units: ReadingUnit[] = [];
  for (const [index, chapter] of chapters.entries()) {
    const html = await archive.readText(chapter.path);
    const parsed = await parseHtml(html);
    for (const unit of parsed) {
      units.push({
        ...unit,
        reference: (String(index + 1) + ' · ' + unit.reference).slice(0, 256),
        ordinal: units.length,
      });
      if (units.length > 50000) throw new Error('Too many EPUB reading units');
    }
  }
  if (!units.length) throw new Error('Empty EPUB');
  return units;
}
