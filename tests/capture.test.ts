import { expect, test } from "vitest";
import { createTestDatabase } from "./helpers/d1";
import worker from "../apps/api/src/index";
import { youtubeVideo } from "@rodkisten/jardim-capture";

test("capture strips tracking and rejects unrelated hosts, credentials, malformed IDs and URLs", () => {
  expect(
    youtubeVideo(
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=private&search=secret",
    ),
  ).toEqual({
    id: "dQw4w9WgXcQ",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  });
  for (const url of [
    "broken",
    "http://youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtube.com.evil/watch?v=dQw4w9WgXcQ",
    "https://secret@youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtube.com/watch?v=bad",
  ])
    expect(youtubeVideo(url)).toBeNull();
});

test("device append-only scope, atomic retry, provenance, second-device pull and revocation", async () => {
  const { binding: DB, sqlite, close } = createTestDatabase();
  const origin = "https://jardim.migos.club";
  const env = {
    DB,
    JARDIM_PASSWORD: "test-password",
    APP_ORIGIN: origin,
  } as Env;
  const request = (path: string, init: RequestInit = {}) =>
    worker.fetch(new Request(origin + path, init), env);
  try {
    const login = await request("/auth/login", {
      method: "POST",
      headers: { origin },
      body: "password=test-password",
    });
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    expect(
      (
        await request("/v1/devices", {
          method: "POST",
          headers: { cookie },
          body: "{}",
        })
      ).status,
    ).toBe(403);
    const created = await request("/v1/devices", {
      method: "POST",
      headers: { origin, cookie },
      body: JSON.stringify({ name: "Safari" }),
    });
    expect(created.status).toBe(201);
    const { id, token } = (await created.json()) as {
      id: string;
      token: string;
    };
    expect(
      sqlite.prepare("SELECT token_hash FROM capture_devices").get()!
        .token_hash,
    ).not.toBe(token);
    const headers = { authorization: `Bearer ${token}` };
    expect((await request("/v1/memories", { headers })).status).toBe(401);
    expect((await request("/v1/devices", { headers })).status).toBe(401);
    const event = {
      id: crypto.randomUUID(),
      title: "Um vídeo",
      url: "https://youtube.com/watch?v=dQw4w9WgXcQ&list=private",
      observedAt: new Date().toISOString(),
    };
    const send = (events: unknown[]) =>
      request("/v1/events/batch", {
        method: "POST",
        headers,
        body: JSON.stringify({ events }),
      });
    for (let i = 0; i < 2; i++)
      expect(await (await send([event])).json()).toEqual({
        acknowledged: [event.id],
      });
    expect(sqlite.prepare("SELECT count(*) AS n FROM memories").get()!.n).toBe(
      1,
    );
    expect(
      sqlite.prepare("SELECT url FROM capture_events").get()!.url,
    ).not.toContain("private");
    const page = (await (
      await request("/v1/sync/bootstrap", { headers: { cookie } })
    ).json()) as {
      memories: { id: string; body: string }[];
    };
    expect(page.memories[0].id).toBe(event.id);
    expect(page.memories[0].body).toContain(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    );
    expect(
      (
        await send([
          { ...event, id: crypto.randomUUID(), url: "https://evil.example/" },
        ])
      ).status,
    ).toBe(400);
    expect(
      (await send([{ ...event, id: crypto.randomUUID(), url: "broken" }]))
        .status,
    ).toBe(400);
    expect(
      (
        await send([
          {
            ...event,
            id: crypto.randomUUID(),
            observedAt: "2099-01-01T00:00:00.000Z",
          },
        ])
      ).status,
    ).toBe(400);
    expect((await send([{ ...event, body: "not allowed" }])).status).toBe(400);
    expect(
      (
        await request(`/v1/devices/${id}`, {
          method: "DELETE",
          headers: { origin, cookie },
        })
      ).status,
    ).toBe(200);
    expect((await send([event])).status).toBe(401);
    const list = await (
      await request("/v1/devices", { headers: { cookie } })
    ).json();
    expect(JSON.stringify(list)).not.toContain(token);
  } finally {
    close();
  }
});

test("Google My Activity capture is idempotent and rejects unsafe metadata", async () => {
  const { binding: DB, sqlite, close } = createTestDatabase();
  const origin = "https://jardim.migos.club";
  const env = {
    DB,
    JARDIM_PASSWORD: "test-password",
    APP_ORIGIN: origin,
  } as Env;
  const request = (path: string, init: RequestInit = {}) =>
    worker.fetch(new Request(origin + path, init), env);
  try {
    const login = await request("/auth/login", {
      method: "POST",
      headers: { origin },
      body: "password=test-password",
    });
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    const device = await request("/v1/devices", {
      method: "POST",
      headers: { origin, cookie },
      body: JSON.stringify({ name: "Browser" }),
    });
    expect(device.status).toBe(201);
    const { token } = (await device.json()) as { token: string };
    const event = {
      id: crypto.randomUUID(),
      source: "google_my_activity",
      product: "Chrome",
      detail: "Visitou guia de documentação",
      title: "Visitou guia de documentação",
      url: "https://docs.example.org/guide/",
      observedAt: new Date().toISOString(),
    };
    const send = (value: unknown) =>
      request("/v1/events/batch", {
        method: "POST",
        headers: { authorization: "Bearer " + token },
        body: JSON.stringify({ events: [value] }),
      });
    expect((await send(event)).status).toBe(200);
    expect((await send(event)).status).toBe(200);
    expect(sqlite.prepare("SELECT count(*) AS n FROM memories").get()!.n).toBe(
      0,
    );
    expect(
      sqlite.prepare("SELECT count(*) AS n FROM activity_records").get()!.n,
    ).toBe(1);
    expect(
      sqlite.prepare("SELECT detail FROM activity_records").get()!.detail,
    ).toContain("guia");
    for (const invalid of [
      { ...event, id: crypto.randomUUID(), url: "http://docs.example.org/" },
      {
        ...event,
        id: crypto.randomUUID(),
        url: "https://docs.example.org/?private=1",
      },
      { ...event, id: crypto.randomUUID(), product: "" },
      { ...event, id: crypto.randomUUID(), detail: "" },
    ])
      expect((await send(invalid)).status).toBe(400);
    expect(
      sqlite.prepare("SELECT count(*) AS n FROM activity_records").get()!.n,
    ).toBe(1);
    const video = {
      ...event,
      id: crypto.randomUUID(),
      product: "YouTube",
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=private",
    };
    expect((await send(video)).status).toBe(200);
    expect(
      sqlite
        .prepare("SELECT url FROM activity_records WHERE id=?")
        .get(video.id)!.url,
    ).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  } finally {
    close();
  }
});

test("activity observatory is private, filters records and logs duplicate retries across devices", async () => {
  const { binding: DB, sqlite, close } = createTestDatabase();
  const origin = "https://jardim.migos.club";
  const env = {
    DB,
    JARDIM_PASSWORD: "test-password",
    APP_ORIGIN: origin,
  } as Env;
  const request = (path: string, init: RequestInit = {}) =>
    worker.fetch(new Request(origin + path, init), env);
  try {
    expect((await request("/v2/activity")).status).toBe(401);
    expect((await request("/v2/activity/overview")).status).toBe(401);
    const login = await request("/auth/login", {
      method: "POST",
      headers: { origin },
      body: "password=test-password",
    });
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    const create = async (name: string) => {
      const response = await request("/v1/devices", {
        method: "POST",
        headers: { origin, cookie },
        body: JSON.stringify({ name }),
      });
      return ((await response.json()) as { token: string }).token;
    };
    const first = await create("Chrome");
    const second = await create("Takeout");
    const send = async (token: string, events: unknown[]) => {
      const response = await request("/v1/events/batch", {
        method: "POST",
        headers: { authorization: "Bearer " + token },
        body: JSON.stringify({ events }),
      });
      expect(response.status).toBe(200);
      return response.json() as Promise<{
        acknowledged: string[];
        accepted: number;
        duplicate: number;
      }>;
    };
    const event = {
      id: crypto.randomUUID(),
      source: "google_my_activity",
      product: "Chrome",
      detail: "Leu documentação de Zsh",
      title: "Leu documentação de Zsh",
      url: "https://docs.example.org/guide",
      observedAt: new Date().toISOString(),
    };
    expect(await send(first, [event])).toMatchObject({
      acknowledged: [event.id],
      accepted: 1,
      duplicate: 0,
    });
    expect(await send(first, [event])).toMatchObject({
      acknowledged: [event.id],
      accepted: 0,
      duplicate: 1,
    });
    const duplicate = { ...event, id: crypto.randomUUID() };
    expect(await send(second, [duplicate])).toMatchObject({
      acknowledged: [duplicate.id],
      accepted: 0,
      duplicate: 1,
    });
    expect(
      sqlite.prepare("SELECT count(*) AS n FROM activity_records").get()!.n,
    ).toBe(1);
    expect(
      sqlite.prepare("SELECT count(*) AS n FROM capture_ingest_log").get()!.n,
    ).toBe(3);
    expect(
      (
        await request("/v2/activity", {
          headers: { authorization: "Bearer " + second },
        })
      ).status,
    ).toBe(401);
    const overview = (await (
      await request("/v2/activity/overview", { headers: { cookie } })
    ).json()) as {
      total: number;
      duplicatesLogged: number;
      logs: { status: string; device: string }[];
      last7Days: unknown[];
    };
    expect(overview.total).toBe(1);
    expect(overview.duplicatesLogged).toBe(2);
    expect(overview.logs.map((row) => row.status)).toEqual([
      "duplicate",
      "duplicate",
      "accepted",
    ]);
    expect(JSON.stringify(overview)).not.toContain(first);
    const page = (await (
      await request("/v2/activity?q=Zsh&source=google_my_activity&limit=1", {
        headers: { cookie },
      })
    ).json()) as {
      items: { detail: string; device: string }[];
      nextCursor: string | null;
    };
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      detail: "Leu documentação de Zsh",
      device: "Chrome",
    });
    expect(page.nextCursor).toBeNull();
    const none = (await (
      await request("/v2/activity?q=___not_found___", { headers: { cookie } })
    ).json()) as { items: unknown[] };
    expect(none.items).toHaveLength(0);
    expect(
      (await request("/v2/activity?before=broken", { headers: { cookie } }))
        .status,
    ).toBe(400);
    expect(
      (await request("/v2/activity?source=unknown", { headers: { cookie } }))
        .status,
    ).toBe(400);
  } finally {
    close();
  }
});
