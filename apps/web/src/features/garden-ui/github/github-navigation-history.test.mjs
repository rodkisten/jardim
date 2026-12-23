import assert from "node:assert/strict";
import test from "node:test";

import {
  createNavigationHistory,
  visitNavigation,
  moveNavigation,
  MAX_NAVIGATION_ENTRIES,
} from "./github-navigation-history.ts";

const a = { filename: "a.ts", mode: "diff" };
const b = { filename: "b.ts", mode: "after" };
const c = { filename: "c.ts", mode: "before" };

function historyOf(...entries) {
  return entries.reduce(visitNavigation, createNavigationHistory());
}

test("starts with empty history", () => {
  assert.deepEqual(createNavigationHistory(), {
    entries: [],
    cursor: -1,
  });
});

test("records first visit", () => {
  const history = historyOf(a);

  assert.deepEqual(history.entries, [a]);
  assert.equal(history.cursor, 0);
});

test("deduplicates consecutive visits", () => {
  const history = historyOf(a);

  assert.equal(visitNavigation(history, a), history);
});

test("tracks mode changes independently", () => {
  const history = historyOf(
    a,
    { ...a, mode: "before" },
    { ...a, mode: "after" },
  );

  assert.equal(history.entries.length, 3);
  assert.equal(history.cursor, 2);
});

test("preserves history during back and forward", () => {
  const history = historyOf(a, b, c);
  const back = moveNavigation(history, 1);
  const forward = moveNavigation(back, 2);

  assert.equal(back.cursor, 1);
  assert.deepEqual(back.entries, [a, b, c]);
  assert.deepEqual(forward, history);
});

test("truncates forward branch after new visit", () => {
  const history = historyOf(a, b, c);
  const back = moveNavigation(history, 0);

  const next = visitNavigation(back, c);

  assert.deepEqual(next.entries, [a, c]);
  assert.equal(next.cursor, 1);
});

test("same visit after back preserves forward branch", () => {
  const history = moveNavigation(historyOf(a, b), 0);

  assert.equal(visitNavigation(history, a), history);
});

test("rejects invalid cursor positions", () => {
  const history = historyOf(a, b);

  for (const cursor of [-1, 2, 1.5, NaN, Infinity]) {
    assert.equal(moveNavigation(history, cursor), history);
  }
});

test("bounds memory and retains latest visit", () => {
  let history = createNavigationHistory();

  for (let index = 0; index < 100; index++) {
    history = visitNavigation(history, {
      filename: `file-${index}.ts`,
      mode: "diff",
    });
  }

  assert.equal(history.entries.length, MAX_NAVIGATION_ENTRIES);

  assert.equal(history.cursor, MAX_NAVIGATION_ENTRIES - 1);

  assert.equal(history.entries[history.cursor].filename, "file-99.ts");

  assert.equal(history.entries[0].filename, "file-36.ts");
});

test("does not mutate previous history", () => {
  const history = historyOf(a);
  const next = visitNavigation(history, b);

  assert.deepEqual(history.entries, [a]);
  assert.deepEqual(next.entries, [a, b]);
});
