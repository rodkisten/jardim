import { PARSER_VERSION } from './preview';
import { importUnits, registerEdition } from '../scriptorium-import';
import { acquireHtml } from './acquire';
import { parseSourceHtml } from './adapters';
import { unitBatches } from './normalize';

type ImportRequest = {
  url: string;
  expectedSha256: string;
  parserVersion: string;
  title: string;
  label: string;
  kind: 'book' | 'document' | 'catechism' | 'bible';
  permission: {
    basis: 'public-domain' | 'open-license' | 'private-authorized';
    evidence: string;
  };
};

/** Import an authorized edition without modifying existing reading units. */
export async function importHtmlEdition(
  db: D1Database,
  bucket: R2Bucket,
  owner: string,
  input: ImportRequest,
) {
  if (!owner || !input || !input.permission ||
    !['public-domain', 'open-license', 'private-authorized'].includes(input.permission.basis) ||
    typeof input.permission.evidence !== 'string' || !input.permission.evidence.trim() ||
    input.permission.evidence.length > 512 ||
    typeof input.title !== 'string' || !input.title.trim() || input.title.length > 256 ||
    typeof input.label !== 'string' || !input.label.trim() || input.label.length > 256 ||
    !['book', 'document', 'catechism', 'bible'].includes(input.kind)) {
    throw new Error('Invalid edition or missing permission evidence');
  }
  const original = await acquireHtml(input.url);
  if (input.expectedSha256 !== original.sha256 || input.parserVersion !== PARSER_VERSION) {
    throw new Error('Preview changed; review the document again');
  }
  const parsed = await parseSourceHtml(original.url, original.html);
  const sourceKey = 'scriptorium/' + owner + '/' + original.sha256;
  if (!(await bucket.head(sourceKey))) {
    await bucket.put(sourceKey, original.bytes, {
      httpMetadata: { contentType: 'text/html' },
      customMetadata: {
        sourceUrl: original.url,
        sourceId: original.sourceId,
        parserVersion: PARSER_VERSION,
        permissionBasis: input.permission.basis,
        permissionEvidence: input.permission.evidence,
      },
    });
  }
  const edition = await registerEdition(db, owner, {
    title: input.title,
    label: input.label,
    kind: input.kind,
    sourceSha256: original.sha256,
    sourceKey,
  });
  let inserted = 0;
  for (const batch of unitBatches(parsed.units)) {
    const result = await importUnits(db, owner, edition.id, batch);
    inserted += result.inserted;
  }
  return { editionId: edition.id, received: parsed.units.length, inserted };
}
