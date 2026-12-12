import { describe, expect, it } from "vitest";
import { planDraftStage } from "./composer-cloud-plan";
const base = {
  remoteRevision: 1,
  baselineRevision: 1,
  pending: false,
  hasAttachments: false,
  envelopeBytes: 1024,
  deleted: false,
  unchanged: false,
};
describe("composer cloud staging", () => {
  it("stages a changed draft", () =>
    expect(planDraftStage(base)).toBe("stage"));
  it("preserves divergent edits", () =>
    expect(planDraftStage({ ...base, remoteRevision: 2 })).toBe("conflict"));
  it("never replaces an outstanding mutation", () =>
    expect(planDraftStage({ ...base, pending: true })).toBe("wait"));
  it("never silently drops attachments", () =>
    expect(planDraftStage({ ...base, hasAttachments: true })).toBe(
      "attachments-required",
    ));
  it("rejects oversized envelopes", () =>
    expect(planDraftStage({ ...base, envelopeBytes: 65537 })).toBe(
      "oversized",
    ));
  it("avoids empty initial tombstones", () =>
    expect(
      planDraftStage({
        ...base,
        remoteRevision: 0,
        baselineRevision: 0,
        deleted: true,
      }),
    ).toBe("noop"));
  it("allows revision-checked tombstones", () =>
    expect(planDraftStage({ ...base, deleted: true })).toBe("stage"));
  it("skips unchanged drafts", () =>
    expect(planDraftStage({ ...base, unchanged: true })).toBe("noop"));
});
