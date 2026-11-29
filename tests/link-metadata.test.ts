import { expect, test } from 'vitest';
import { normalizeUrl, linkPreview } from '../apps/api/src/link-preview';

test('rejects private hosts, credentials and unsupported protocols', () => {
  for (const url of [
    'https://127.0.0.1',
    'https://192.168.1.1',
    'https://localhost',
    'https://github.com@evil.test',
    'ftp://github.com',
  ]) expect(normalizeUrl(url)).toBeNull();
});

test('normalizes public URLs and strips fragments', () => {
  expect(normalizeUrl('github.com/test#readme')?.href).toBe('https://github.com/test');
});

test('does not follow redirects', async () => {
  const result = await linkPreview(
    new URL('https://jardim.test/v2/link-preview?url=https://github.com/test'),
    async (_input, init) => {
      expect(init?.redirect).toBe('manual');
      return new Response(null, { status: 302, headers: { Location: 'http://127.0.0.1' } });
    },
  );
  expect(result.status).toBe(422);
});
