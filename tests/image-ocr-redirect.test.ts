import { describe, expect, it, vi } from "vitest";
import { recognizeOrbImage } from "../apps/api/src/image-ocr-transport";

describe("OCR service binding request", () => {
  function fixture(status = 200) {
    const digest = "a".repeat(64);
    const image = {
      size: 24,
      customMetadata: { sha256: digest },
      httpMetadata: { contentType: "image/png" },
    } as unknown as R2ObjectBody;
    const fetcher = vi.fn(async (request: Request) => {
      // Workerd without fetch_redirect_error rejects this mode before dispatch.
      if (request.redirect === "error")
        throw new TypeError("Invalid redirect value");
      return Response.json(
        { schemaVersion: 1, engine: "tesseract", text: "Memória visual" },
        { status },
      );
    });
    const env = {
      ORB_MEDIA: { head: async () => ({}) },
      ORB_MEDIA_API: { fetch: fetcher },
      ORB_MEDIA_TOKEN: "test-token",
    } as unknown as Env;
    return { env, image, fetcher };
  }

  it("dispatches with manual redirect mode and tenant-scoped key", async () => {
    const { env, image, fetcher } = fixture();
    await expect(recognizeOrbImage(env, image)).resolves.toMatchObject({
      text: "Memória visual",
    });
    const request = fetcher.mock.calls[0]![0];
    expect(request.redirect).toBe("manual");
    expect(await request.json()).toEqual({
      key: "originals/tenants/jardim/ocr/" + "a".repeat(64),
    });
  });

  it("rejects redirects instead of forwarding credentials", async () => {
    const { env, image } = fixture(302);
    await expect(recognizeOrbImage(env, image)).rejects.toThrow(
      "ocr_remote_http_302",
    );
  });
});
