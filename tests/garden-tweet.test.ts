import { describe, expect, it } from "vitest";
import { isTweetLink } from "../apps/web/src/components/GardenTweet";

describe("GardenTweet", () => {
  it("accepts only HTTPS public post URL forms", () => {
    expect(isTweetLink("https://x.com/example/status/123?s=20")).toBe(true);
    expect(isTweetLink("https://twitter.com/i/web/status/123")).toBe(true);
    expect(isTweetLink("https://x.com/example/status/123/photo/1")).toBe(true);
    expect(isTweetLink("https://x.com.evil.test/example/status/123")).toBe(false);
    expect(isTweetLink("https://x.com/example")).toBe(false);
    expect(isTweetLink("https://user@x.com/example/status/123")).toBe(false);
  });
});
