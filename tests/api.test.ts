import { createTestDatabase } from "./helpers/d1";
import { expect, test, vi } from "vitest";
import worker from "../apps/api/src/index";
// Execute the actual migration and Worker SQL against SQLite; D1 remote smoke is separate.
test("login, atomic idempotent push, pull, logout and login rate limit", async () => {
  const { binding: db, sqlite } = createTestDatabase();
  const ocrAssets = vi.fn(async () => new Response("test model"));
  const env = {
    DB: db,
    JARDIM_PASSWORD: "test-password",
    APP_ORIGIN: "https://jardim.migos.club",
    OCR_ASSETS: { fetch: ocrAssets },
  } as unknown as Env;
  const origin = env.APP_ORIGIN;
  const request = (path: string, init: RequestInit = {}) =>
    worker.fetch(new Request(origin + path, init), env);
  const login = await request("/auth/login", {
    method: "POST",
    headers: { origin },
    body: "password=test-password",
  });
  expect(login.status).toBe(303);
  const cookie = login.headers.get("set-cookie")!.split(";")[0];
  expect(cookie.startsWith("__Host-jardim=")).toBe(true);
  const memory = {
    id: crypto.randomUUID(),
    title: "Momento",
    body: "Conteúdo",
    tags: ["vida"],
    createdAt: new Date().toISOString(),
  };
  const op = { operationId: crypto.randomUUID(), memory };
  for (let i = 0; i < 2; i++) {
    const res = await request("/v1/sync/push", {
      method: "POST",
      headers: { origin, cookie },
      body: JSON.stringify({ operations: [op] }),
    });
    expect(await res.json()).toEqual({ acknowledged: [op.operationId] });
  }
  expect(sqlite.prepare("SELECT count(*) AS n FROM memories").get()!.n).toBe(1);
  const pull = await request("/v1/memories", { headers: { cookie } });
  expect(((await pull.json()) as { memories: unknown[] }).memories).toEqual([
    memory,
  ]);
  for (const endpoint of [
    "/v1/sync/bootstrap?cursor=999",
    "/v1/sync/pull?cursor=0",
  ]) {
    const page = await request(endpoint, { headers: { cookie } });
    expect(((await page.json()) as { memories: unknown[] }).memories).toEqual([
      memory,
    ]);
  }
  const empty = await request("/v1/sync/pull?cursor=1", {
    headers: { cookie },
  });
  expect(await empty.json()).toEqual({
    memories: [],
    cursor: 1,
    hasMore: false,
  });
  expect((await request("/ocr/v7/por.traineddata.gz")).status).toBe(401);
  expect(ocrAssets).not.toHaveBeenCalled();
  const model = await request("/ocr/v7/por.traineddata.gz", {
    headers: { cookie },
  });
  expect(await model.text()).toBe("test model");
  expect(ocrAssets).toHaveBeenCalledTimes(1);
  const asset = await request("/assets/private.js");
  expect(await asset.text()).toContain("Sua senha");
  expect(
    (
      await request("/auth/logout", {
        method: "POST",
        headers: { origin, cookie },
      })
    ).status,
  ).toBe(303);
  expect((await request("/v1/memories", { headers: { cookie } })).status).toBe(
    401,
  );
  let status = 0;
  for (let i = 0; i < 11; i++)
    status = (
      await request("/auth/login", {
        method: "POST",
        headers: { origin },
        body: "password=wrong",
      })
    ).status;
  expect(status).toBe(429);
  sqlite.close();
});

test("acoustic enrichment requires a valid session, origin and bounded ID-only body", async () => {
  const { binding: db, sqlite } = createTestDatabase();
  const env = {
    DB: db,
    JARDIM_PASSWORD: "test-password",
    APP_ORIGIN: "https://jardim.migos.club",
  } as Env;
  const origin = env.APP_ORIGIN;
  const route = "/v2/music/acoustic-enrichment";
  const request = (path: string, init: RequestInit) =>
    worker.fetch(new Request(origin + path, init), env);
  const spotifyId = "1234567890123456789012";
  const body = JSON.stringify({ ids: [spotifyId] });
  const external = vi.spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({
      content: [
        { href: "https://open.spotify.com/track/" + spotifyId, tempo: 100 },
      ],
    }),
  );
  try {
    expect(
      (await request(route, { method: "POST", headers: { origin }, body }))
        .status,
    ).toBe(401);
    const login = await request("/auth/login", {
      method: "POST",
      headers: { origin },
      body: "password=test-password",
    });
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    expect(
      (
        await request(route, {
          method: "POST",
          headers: { cookie, origin: "https://evil.example" },
          body,
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(route, {
          method: "POST",
          headers: { cookie, origin },
          body: JSON.stringify({ ids: [spotifyId], note: "private" }),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(route, {
          method: "POST",
          headers: { cookie, origin },
          body: "x".repeat(1025),
        })
      ).status,
    ).toBe(413);
    expect(external).not.toHaveBeenCalled();
    const valid = await request(route, {
      method: "POST",
      headers: { cookie, origin },
      body,
    });
    expect(valid.status).toBe(200);
    expect(await valid.json()).toMatchObject({
      status: "ok",
      tracks: [{ spotifyId, measurements: [{ dimension: "bpm", value: 100 }] }],
    });
    expect(external).toHaveBeenCalledTimes(1);
  } finally {
    external.mockRestore();
    sqlite.close();
  }
});
