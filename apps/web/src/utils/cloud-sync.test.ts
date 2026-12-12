import { describe, expect, it } from "vitest";
import { retryDelay } from "./cloud-sync";
describe("sync retry", () => {
  it("backs off exponentially", () => {
    expect(retryDelay(0)).toBe(1000);
    expect(retryDelay(3)).toBe(8000);
  });
  it("bounds retry delay", () => {
    expect(retryDelay(100)).toBeLessThanOrEqual(300000);
  });
});

import { matchesAcknowledgement } from "./cloud-sync-equality";
describe("convergent acknowledgement", () => {
  const mutation = {
    expectedRevision: 3,
    deleted: false,
    payload: { a: 1, b: 2 },
  };
  it("accepts equivalent reordered payload at next revision", () =>
    expect(
      matchesAcknowledgement(mutation, {
        revision: "4",
        deleted: false,
        payload: { b: 2, a: 1 },
      }),
    ).toBe(true));
  it("rejects later revision or divergent payload", () => {
    expect(
      matchesAcknowledgement(mutation, {
        revision: "5",
        deleted: false,
        payload: mutation.payload,
      }),
    ).toBe(false);
    expect(
      matchesAcknowledgement(mutation, {
        revision: "4",
        deleted: false,
        payload: { a: 2 },
      }),
    ).toBe(false);
  });
  it("recognizes matching tombstones", () =>
    expect(
      matchesAcknowledgement(
        { expectedRevision: 3, deleted: true, payload: null },
        { revision: "4", deleted: true, payload: null },
      ),
    ).toBe(true));
});
