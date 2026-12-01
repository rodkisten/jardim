import { describe, expect, it } from 'vitest';
import { transferFiles } from './transfer-files';
describe('clipboard files', () => {
  it('handles absent transfer', () => expect(transferFiles(null)).toEqual([]));
  it('reads item fallback', () => {
    const file = new File(['image'], 'paste.png', { type: 'image/png' });
    const data = {
      files: [],
      items: [{ kind: 'file', getAsFile: () => file }],
    } as unknown as DataTransfer;
    expect(transferFiles(data)).toEqual([file]);
  });
});
