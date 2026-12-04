import { describe, expect, it } from 'vitest';
import { calendarLink } from '../apps/api/src/saints';

describe('Canção Nova calendar links', () => {
  it('requires the entire selected date', () => {
    expect(calendarLink('/santo/exemplo/?sAno=2026&sDia=5&sMes=12', '2026-12-05')).toContain('/santo/exemplo/');
    expect(calendarLink('/santo/exemplo/?sAno=2025&sDia=5&sMes=12', '2026-12-05')).toBeNull();
    expect(calendarLink('https://example.org/santo/exemplo/?sAno=2026&sDia=5&sMes=12', '2026-12-05')).toBeNull();
  });
});
