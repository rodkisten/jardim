import { describe, expect, it, vi } from "vitest";
import { gatewayRequest } from "./server/api-gateway";

const base = "https://jardim.example";

describe("production gateway resources", () => {
  it.each(["/health", "/downloads/jardim-youtube.user.js"])(
    "forwards backend resource %s",
    async (path) => {
      const fetch = vi.fn(async () => new Response("ok"));

      const response = await gatewayRequest(new Request(base + path), {
        fetch,
      });

      expect(response?.status).toBe(200);
      expect(fetch).toHaveBeenCalledOnce();
    },
  );

  it.each([
    "/",
    "/timeline",
    "/media/track/example",
    "/sw.js",
    "/manifest.webmanifest",
  ])("preserves frontend ownership of %s", async (path) => {
    const fetch = vi.fn(async () => new Response("ok"));

    const response = await gatewayRequest(new Request(base + path), { fetch });

    expect(response).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects arbitrary external redirects", async () => {
    const fetch = vi.fn(
      async () =>
        new Response(null, {
          status: 302,
          headers: {
            location: "https://untrusted.example",
          },
        }),
    );

    const response = await gatewayRequest(new Request(base + "/v2/activity"), {
      fetch,
    });

    expect(response?.status).toBe(502);
  });
});
