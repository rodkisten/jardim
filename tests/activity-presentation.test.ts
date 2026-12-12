import { describe, expect, it } from "vitest";
import { describeActivity } from "../apps/web/src/features/activity/lib/presentation";
import type { ActivityRecord } from "../apps/web/src/features/activity/lib/types";

function item(
  url: string,
  detail = "Visitou uma página",
  source: ActivityRecord["source"] = "google_my_activity",
): ActivityRecord {
  return {
    id: "example",
    source,
    product: "Chrome",
    detail,
    observedAt: "2026-12-02T13:00:00Z",
    receivedAt: "2026-12-02T13:00:00Z",
    url,
    device: null,
  };
}

describe("rich activity presentation", () => {
  it("shares the repository OG preview between files and folders while preserving destinations", () => {
    const file = describeActivity(
      item(
        "https://github.com/actions/toolkit/blob/main/packages/core/src/summary.ts",
      ),
    );
    const folder = describeActivity(
      item("https://github.com/actions/toolkit/tree/main/packages/core"),
    );
    expect(file).toMatchObject({
      kind: "file",
      title: "summary.ts",
      context: "actions/toolkit · main/packages/core/src/summary.ts",
      automatic: true,
      previewUrl: "https://github.com/actions/toolkit",
    });
    expect(folder).toMatchObject({
      kind: "folder",
      previewUrl: file.previewUrl,
    });
    expect(file.href).toContain("/blob/main/");
    expect(folder.href).toContain("/tree/main/");
  });

  it("canonicalizes known media links without retaining tracking parameters", () => {
    const video = describeActivity(
      item(
        "https://www.youtube.com/watch?v=abcdefghijk&list=private",
        "Assistiu a um vídeo",
        "youtube_history",
      ),
    );
    expect(video).toMatchObject({
      kind: "video",
      provider: "YouTube",
      previewUrl: "https://www.youtube.com/watch?v=abcdefghijk",
      automatic: true,
    });
    expect(
      describeActivity(
        item("https://www.imdb.com/title/tt1234567/", "Um filme", "imdb"),
      ),
    ).toMatchObject({ kind: "poster", provider: "IMDb", automatic: true });
  });

  it("does not enrich private, unsafe, search or ambiguous media history", () => {
    for (const url of [
      "https://myactivity.google.com/myactivity",
      "https://www.netflix.com/viewingactivity",
      "https://www.netflix.com/watch/123",
      "https://accounts.google.com/",
      "https://docs.google.com/document/d/123",
      "https://example.org/settings",
      "https://example.org/blog/%73ettings",
      "https://example.org/private?token=123",
      "https://127.0.0.1/",
      "https://orb.migos.club/",
      "javascript:alert(1)",
    ])
      expect(describeActivity(item(url)).previewUrl).toBeUndefined();
    expect(
      describeActivity(
        item("https://www.google.com/search", "Pesquisou por algo"),
      ).previewUrl,
    ).toBeUndefined();
    expect(describeActivity(item("javascript:alert(1)")).href).toBeUndefined();
  });

  it("automatically enriches public articles and requires a tap for ambiguous web links", () => {
    expect(
      describeActivity(item("https://example.org/blog/some-post")),
    ).toMatchObject({
      automatic: true,
      previewUrl: "https://example.org/blog/some-post",
    });
    expect(
      describeActivity(item("https://example.org/some-page")),
    ).toMatchObject({
      automatic: false,
      previewUrl: "https://example.org/some-page",
    });
  });
});
