import { describe, expect, it } from "vitest";
import { isTweetLink, parseTweet } from "../apps/web/src/components/GardenTweet";
import { mediaRatio } from "../apps/web/src/components/GardenTweetGallery";

describe("GardenTweet", () => {
  it("preserves valid GIF and video media and rejects external hosts", () => {
    const result = parseTweet({
      id: "123", username: "example", name: "Example", text: "Post",
      createdAt: "2026-01-01T00:00:00Z",
      avatar: "https://pbs.twimg.com/avatar.jpg",
      media: [
        { type: "gif", url: "https://video.twimg.com/gif/a.mp4", width: 640, height: 320 },
        { type: "video", url: "https://video.twimg.com/video/a.mp4" },
        { type: "photo", url: "https://pbs.twimg.com/photo.jpg", alt: "Photo" },
        { type: "video", url: "https://example.org/a.mp4" },
      ],
    });
    expect(result?.media.map((item) => item.type)).toEqual(["gif", "video", "photo"]);
    expect(mediaRatio(result!.media[0]!)).toBe(2);
    expect(result?.media[2]?.alt).toBe("Photo");
  });
  it("accepts only HTTPS public post URL forms", () => {
    expect(isTweetLink("https://x.com/example/status/123?s=20")).toBe(true);
    expect(isTweetLink("https://twitter.com/i/web/status/123")).toBe(true);
    expect(isTweetLink("https://x.com/example/status/123/photo/1")).toBe(true);
    expect(isTweetLink("https://x.com.evil.test/example/status/123")).toBe(false);
    expect(isTweetLink("https://x.com/example")).toBe(false);
    expect(isTweetLink("https://user@x.com/example/status/123")).toBe(false);
  });
});
