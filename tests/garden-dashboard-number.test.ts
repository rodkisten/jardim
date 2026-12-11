import { expect, it } from 'vitest';
import { parseDashboardNumber } from '../apps/web/src/features/garden-ui/dashboard-number';

it('parses pt-BR dashboard values and rejects malformed grouping', () => {
  expect(parseDashboardNumber('1.234,56')).toBe(1234.56);
  expect(parseDashboardNumber('-0,5')).toBe(-0.5);
  expect(parseDashboardNumber('0')).toBe(0);
  expect(parseDashboardNumber('1.2')).toBeNull();
  expect(parseDashboardNumber('')).toBeNull();
  expect(parseDashboardNumber('Infinity')).toBeNull();
});
