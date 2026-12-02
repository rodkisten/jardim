import { describe, expect, it } from 'vitest';
import { hashtagParts, memoryHashtags, normalizeTag, matchesHashtag } from '../apps/web/src/utils/hashtags';
describe('Pétalas hashtags', () => {
  it('normalizes Unicode and case', () => {
    expect(normalizeTag('#REFLEXÃO')).toBe('reflexão');
    expect(normalizeTag('reflexa\u0303o')).toBe('reflexão');
  });
  it('ignores URL fragments and deduplicates tags', () => {
    const memory = { title: '#Vida', body: '#vida #reflexão https://example.com/#ignored', tags: ['VIDA'] };
    expect(memoryHashtags(memory)).toEqual(['vida','reflexão']);
    expect(matchesHashtag(memory,'vid')).toBe(false);
    expect(hashtagParts('https://example.com/#ignored').some(part => part.tag)).toBe(false);
  });
});
