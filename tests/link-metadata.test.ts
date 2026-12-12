import { expect, test } from "vitest";
import {
  normalizeUrl,
  linkPreview,
  resolveMetadata,
} from "../apps/api/src/link-preview";

test("rejects private hosts, credentials and unsupported protocols", () => {
  for (const url of [
    "https://127.0.0.1",
    "https://192.168.1.1",
    "https://localhost",
    "https://github.com@evil.test",
    "ftp://github.com",
  ])
    expect(normalizeUrl(url)).toBeNull();
});

test("prefers Open Graph metadata over Twitter and HTML fallbacks", () => {
  expect(
    resolveMetadata(
      {
        "og:title": "  Open   Graph ",
        "twitter:title": "Twitter",
        "og:description": "Description",
        "og:image:secure_url": "https://example.com/secure.png",
        "og:image": "https://example.com/image.png",
      },
      "HTML",
    ),
  ).toEqual({
    title: "Open Graph",
    icon: "",
    favicon: "",
    description: "Description",
    image: "https://example.com/secure.png",
  });
});

test("uses Twitter and HTML fallbacks and bounds metadata lengths", () => {
  expect(
    resolveMetadata({
      "twitter:title": "Twitter",
      description: "a".repeat(600),
    }).title,
  ).toBe("Twitter");
  expect(
    resolveMetadata({ description: "a".repeat(600) }).description,
  ).toHaveLength(500);
  expect(resolveMetadata({}, " HTML title ").title).toBe("HTML title");
});

test("normalizes public URLs and strips fragments", () => {
  expect(normalizeUrl("github.com/test#readme")?.href).toBe(
    "https://github.com/test",
  );
});

test("does not follow redirects", async () => {
  const result = await linkPreview(
    new URL("https://jardim.test/v2/link-preview?url=https://github.com/test"),
    async (_input, init) => {
      expect(init?.redirect).toBe("manual");
      return new Response(null, {
        status: 302,
        headers: { Location: "http://127.0.0.1" },
      });
    },
  );
  expect(result.status).toBe(422);
});
