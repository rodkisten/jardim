import { expect, it } from 'vitest';
import { createBlockCollector } from './html';

it('flushes implicitly closed paragraphs and ignores stale closing callbacks', () => {
  const c = createBlockCollector();
  const end = c.start('p');
  c.text('A');
  c.start('p');
  end();
  c.text('B');
  expect(c.finish().map(unit => unit.body)).toEqual(['A', 'B']);
});

it('preserves nested block boundaries and inline text', () => {
  const c = createBlockCollector();
  const end = c.start('li');
  c.start('p');
  c.text('Ora');
  c.text('ção');
  c.start('p');
  c.text('A\nB');
  end();
  expect(c.finish().map(unit => unit.body)).toEqual(['Oração', 'A\nB']);
});
