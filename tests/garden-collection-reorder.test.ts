import { describe, expect, it } from 'vitest';
import { reorderCollection } from '../apps/web/src/features/garden-ui/collection-reorder';

describe('reorderCollection', () => {
  it('preserves identity and does not mutate the input', () => {
    const a = { id: 'a' };
    const b = { id: 'b' };
    const items = [a, b];
    const next = reorderCollection(items, 0, 1);
    expect(next).toEqual([b, a]);
    expect(next?.[1]).toBe(a);
    expect(items).toEqual([a, b]);
  });
  it('rejects invalid indices and no-op moves', () => {
    for (const [from, to] of [[-1, 0], [0, 2], [0, 0], [0.5, 1]]) {
      expect(reorderCollection(['a', 'b'], from!, to!)).toBeNull();
    }
  });
});
