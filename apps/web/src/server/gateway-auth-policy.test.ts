import { describe, expect, it, vi } from "vitest";
import { gatewayAuthMode } from "./gateway-auth-policy";
import { gatewayRequest } from "./api-gateway";

const base = "https://jardim.example";

const serviceRoutes = [
  ["POST", "/v1/events/batch"],
  ["POST", "/v2/inbox/events"],
  ["POST", "/v2/faith/publications"],
  ["POST", "/faith/publications"],
  ["GET", "/v2/faith/publications/fides-et-ratio/day-1"],
  ["GET", "/v2/faith/publications/sacra-scriptura/day-1"],
  ["GET", "/v2/faith/publications/bibliotheca/day-1"],
  ["PUT", "/v2/diary/automated/2026-12-18/morning"],
  ["PUT", "/v2/diary/automated/2026-12-18/evening"],
  ["GET", "/v2/publications/daily"],
  ["PUT", "/v2/publications/daily"],
] as const;

describe("gateway service authentication", () => {
  it.each(serviceRoutes)(
    "preserves backend authentication for %s %s",
    async (method, path) => {
      expect(gatewayAuthMode(path, method)).toBe("service");

      const fetch = vi.fn(async (request: Request) => {
        expect(request.method).toBe(method);

        expect(request.headers.get("authorization")).toBe(
          "Bearer test-service-token",
        );

        expect(request.headers.get("cookie")).toBeNull();

        if (method !== "GET") {
          expect(await request.text()).toBe("{}");
        }

        return Response.json(
          { error: "Backend authorization decision" },
          { status: 401 },
        );
      });

      const response = await gatewayRequest(
        new Request(base + path, {
          method,
          headers: {
            authorization: "Bearer test-service-token",
            cookie: "__Host-jardim=" + "a".repeat(64),
            origin: "https://external.example",
            "content-type": "application/json",
          },
          ...(method === "GET" ? {} : { body: "{}" }),
        }),
        { fetch },
      );

      expect(fetch).toHaveBeenCalledOnce();
      expect(response?.status).toBe(401);

      expect(response?.headers.get("cache-control")).toBe("private, no-store");
    },
  );

  it.each([
    ["PUT", "/v2/preferences"],
    ["POST", "/auth/login"],
    ["POST", "/auth/logout"],
    ["POST", "/v2/publications/daily"],
    ["DELETE", "/v2/publications/daily"],
    ["PUT", "/v2/publications/nested/path"],
    ["POST", "/v1/events/batch/extra"],
    ["PUT", "/v2/diary/automated/invalid/morning"],
  ])("does not expand service privileges for %s %s", async (method, path) => {
    expect(gatewayAuthMode(path, method)).toBe("session");

    const fetch = vi.fn(async () => Response.json({}));

    const response = await gatewayRequest(
      new Request(base + path, {
        method,
        headers: {
          authorization: "Bearer test",
          origin: "https://external.example",
        },
        body: "{}",
      }),
      { fetch },
    );

    expect(response?.status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("delegates missing service credentials to the backend", async () => {
    const fetch = vi.fn(async (request: Request) => {
      expect(request.headers.get("authorization")).toBeNull();

      return Response.json({ code: "UNAUTHORIZED" }, { status: 401 });
    });

    const response = await gatewayRequest(
      new Request(base + "/v2/publications/daily"),
      { fetch },
    );

    expect(fetch).toHaveBeenCalledOnce();
    expect(response?.status).toBe(401);
  });
});
