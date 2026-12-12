import { expect, test, vi } from "vitest";
import { annotations } from "../apps/api/src/scriptorium-annotations";

const endpoint = "https://jardim.example/faith/scriptorium/annotations";

test("anonymous requests cannot access annotation scope", async () => {
  const prepare = vi.fn();
  const db = { prepare } as unknown as D1Database;
  const response = await annotations(
    new Request(endpoint + "?scope=1"),
    db,
    "",
  );
  expect(response.status).toBe(401);
  expect(prepare).not.toHaveBeenCalled();
});
test("scope returns authenticated owner without caching", async () => {
  const db = { prepare: vi.fn() } as unknown as D1Database;
  const response = await annotations(
    new Request(endpoint + "?scope=1"),
    db,
    "reader-a",
  );
  expect(await response.json()).toEqual({ owner: "reader-a" });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
});
test.each(["GET", "POST", "DELETE"])(
  "changed session rejects %s before database access",
  async (method) => {
    const prepare = vi.fn();
    const db = { prepare } as unknown as D1Database;
    const request = new Request(endpoint, {
      method,
      headers: { "X-Annotation-Owner": "reader-a" },
    });
    const response = await annotations(request, db, "reader-b");
    expect(response.status).toBe(403);
    expect(prepare).not.toHaveBeenCalled();
  },
);
