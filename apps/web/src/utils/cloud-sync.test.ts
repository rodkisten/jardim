import { describe, expect, it } from 'vitest';
import { retryDelay } from './cloud-sync';
describe('sync retry', () => {
  it('backs off exponentially', () => { expect(retryDelay(0)).toBe(1000); expect(retryDelay(3)).toBe(8000); });
  it('bounds retry delay', () => { expect(retryDelay(100)).toBeLessThanOrEqual(300000); });
});
