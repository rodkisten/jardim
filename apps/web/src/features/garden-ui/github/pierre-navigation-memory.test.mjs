import assert from "node:assert/strict";
import test from "node:test";

import {
  rememberPierreNavigation,
  pierreNavigationKey,
} from "./pierre-navigation-memory.ts";

const target = [
  "https://github.com/rodkisten/jardim/pull/1",
  "pull",
  "src/example.ts",
];

const anchor = {
  type: "position",
  position: 420,
};

test("merges selection and scroll anchor", () => {
  const memory = new Map();
  const key = pierreNavigationKey(...target, "after", "abc");

  rememberPierreNavigation(memory, key, { anchor });
  rememberPierreNavigation(memory, key, { selection: null });

  assert.deepEqual(memory.get(key), {
    anchor,
    selection: null,
  });
});

test("isolates revision sides", () => {
  assert.notEqual(
    pierreNavigationKey(...target, "before", "abc"),
    pierreNavigationKey(...target, "after", "abc"),
  );
});

test("isolates immutable revisions", () => {
  assert.notEqual(
    pierreNavigationKey(...target, "after", "abc"),
    pierreNavigationKey(...target, "after", "def"),
  );
});

test("bounds navigation memory", () => {
  const memory = new Map();

  for (let index = 0; index < 256; index++) {
    rememberPierreNavigation(memory, `file-${index}`, {
      anchor,
    });
  }

  assert.equal(memory.size, 128);
  assert.equal(memory.has("file-0"), false);
});

test("refreshes eviction order on update", () => {
  const memory = new Map();

  for (let index = 0; index < 128; index++) {
    rememberPierreNavigation(memory, `file-${index}`, {
      anchor,
    });
  }

  rememberPierreNavigation(memory, "file-0", {
    selection: null,
  });

  rememberPierreNavigation(memory, "new-file", {
    anchor,
  });

  assert.equal(memory.has("file-0"), true);
  assert.equal(memory.has("file-1"), false);
});
