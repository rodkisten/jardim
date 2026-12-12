import { expect, test } from "vitest";
import {
  fetchPreviewResource,
  normalizeUrl,
} from "../apps/api/src/link-preview";

test("follows relative public redirects manually", async () => {
  const calls: string[] = [];
  const result = await fetchPreviewResource(
    new URL("https://example.com/start"),
    async (input, init) => {
      expect(init?.redirect).toBe("manual");
      calls.push(String(input));
      return calls.length === 1
        ? new Response(null, { status: 302, headers: { Location: "/end" } })
        : new Response("ok");
    },
    {},
  );
  expect(result.finalUrl.href).toBe("https://example.com/end");
  expect(calls).toHaveLength(2);
});

test("rejects loops, private destinations and HTTPS downgrades", async () => {
  for (const location of [
    "/start",
    "https://127.0.0.1",
    "http://example.com/end",
  ]) {
    await expect(
      fetchPreviewResource(
        new URL("https://example.com/start"),
        async () =>
          new Response(null, { status: 302, headers: { Location: location } }),
        {},
      ),
    ).rejects.toThrow();
  }
});

test("blocks additional local address forms", () => {
  for (const url of [
    "https://localhost.",
    "https://[::ffff:127.0.0.1]",
    "https://100.64.0.1",
  ]) {
    expect(normalizeUrl(url)).toBeNull();
  }
});
