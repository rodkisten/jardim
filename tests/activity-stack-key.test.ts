import { describe, expect, it } from "vitest";
import {
  activityStackKey,
  githubRepository,
} from "../apps/web/src/features/activity/lib/stack-key";
import type { ActivityRecord } from "../apps/web/src/features/activity/lib/types";

const key = (url: string, product = "Chrome") =>
  activityStackKey({
    id: "fixture",
    source: "google_my_activity",
    product,
    url,
    detail: "",
    observedAt: "2026-12-11T12:00:00Z",
    receivedAt: "2026-12-11T12:00:00Z",
    device: null,
  } satisfies ActivityRecord);

describe("activity stack identity", () => {
  it("groups repository subpages and ignores case", () => {
    expect(key("https://github.com/Rodkisten/Jardim/pull/61")).toBe(
      key("https://github.com/rodkisten/jardim/actions"),
    );
  });
  it("keeps different repositories separate", () => {
    expect(key("https://github.com/rodkisten/jardim")).not.toBe(
      key("https://github.com/rodkisten/orb"),
    );
  });
  it("excludes GitHub navigation and lookalike domains from repository identities", () => {
    expect(
      githubRepository("https://github.com/settings/profile"),
    ).toBeUndefined();
    expect(
      githubRepository("https://github.com.example.org/owner/repo"),
    ).toBeUndefined();
  });
  it("normalizes YouTube watch, short and mobile links", () => {
    const id = "abcdefghijk";
    const expected = "https://www.youtube.com/watch?v=" + id;
    for (const url of [
      "https://youtu.be/" + id + "?t=20",
      "https://m.youtube.com/watch?v=" + id,
      "https://www.youtube.com/shorts/" + id,
    ]) {
      expect(key(url, "YouTube")).toBe(expected);
    }
  });
  it("keeps different videos separate and ignores non-video YouTube activity", () => {
    expect(key("https://youtu.be/abcdefghijk", "YouTube")).not.toBe(
      key("https://youtu.be/abcdefghijl", "YouTube"),
    );
    expect(
      key("https://www.youtube.com/feed/history", "YouTube"),
    ).toBeUndefined();
  });
  it("groups ordinary websites by hostname", () => {
    expect(key("https://www.example.org/a")).toBe(key("https://example.org/b"));
  });
  it("ignores empty, malformed and unsupported URLs", () => {
    for (const url of ["", "not a url", "file:///tmp/a"])
      expect(key(url)).toBeUndefined();
  });
});
