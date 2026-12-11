export function bibleDisplayText(span: { text: string; sequence: number; verse: number; part: string }) {
  const clean = span.text.replace(/^[ \t]*A Bíblia de Jerusalém[ \t]*\r?$/gim, '');
  const body = span.sequence === 0
    ? clean.replace(new RegExp('^\\s*'+span.verse+span.part+'(?=\\s|[^0-9])'), '')
    : clean;
  return body.replace(/\s+/g, ' ').trim();
}
