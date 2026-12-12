import { describe, expect, it } from "vitest";
import {
  cloudDraftPayload,
  isPristineComposer,
} from "./composer-cloud-restore";
const draft = { title: "", body: "", tags: "", document: null };
describe("cloud composer recovery", () => {
  it("recognizes a fresh local composer", () =>
    expect(isPristineComposer({ id: "current", draft, attachments: [] })).toBe(
      true,
    ));
  it("protects a cleared generation", () =>
    expect(
      isPristineComposer({
        id: "current",
        revision: "published",
        draft,
        attachments: [],
      }),
    ).toBe(false));
  it("protects unsaved legacy text", () =>
    expect(
      isPristineComposer({
        id: "current",
        draft: { ...draft, body: "local" },
        attachments: [],
      }),
    ).toBe(false));
  it("validates a complete remote envelope", () =>
    expect(
      cloudDraftPayload.safeParse({ draft, notes: [], attachments: [] })
        .success,
    ).toBe(true));
  it("rejects missing manifests", () =>
    expect(cloudDraftPayload.safeParse({ draft, notes: [] }).success).toBe(
      false,
    ));
});
