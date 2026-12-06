/** Strip non-whitespace ASCII control characters while preserving Unicode text. */
export function stripControlCharacters(raw: string): string {
  // eslint-disable-next-line no-control-regex -- intentionally sanitize ASCII control characters
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}
