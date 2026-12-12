import { createTestDatabase } from "./helpers/d1";
import { expect, test } from "vitest";
import worker from "../apps/api/src/index";

test("publicação automática exige serviço, grava na timeline, é idempotente e exporta TXT", async () => {
  const { binding: DB, sqlite } = createTestDatabase();
  const origin = "https://jardim.migos.club";
  const env = {
    DB,
    JARDIM_PASSWORD: "test-password",
    JARDIM_AUTOMATION_TOKEN: "example-service-token",
    APP_ORIGIN: origin,
  } as unknown as Env;
  const path = "/v2/diary/automated/2026-12-02/evening";
  const entry = {
    title: "Colheita do dia",
    markdown: "Uma descoberta real de hoje.",
    tags: ["projetos"],
    music: { title: "Uma canção", artist: "Uma artista" },
    image: {
      alt: "Imagem abstrata",
      mediaId: "4499a9ba-1519-48f0-92de-ceab39ff7c71",
    },
  };
  const publish = (
    body: unknown,
    token = "example-service-token",
    route = path,
  ) =>
    worker.fetch(
      new Request(origin + route, {
        method: "PUT",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }),
      env,
    );

  try {
    expect((await publish(entry, "invalid")).status).toBe(401);
    expect(
      (
        await publish(
          entry,
          "example-service-token",
          "/v2/diary/automated/2026-02-30/evening",
        )
      ).status,
    ).toBe(400);
    const first = await publish(entry);
    expect(first.status).toBe(201);
    const saved = (await first.json()) as {
      id: string;
      textUrl: string;
      created: boolean;
    };
    expect(saved.created).toBe(true);
    const repeated = await publish(entry);
    expect(repeated.status).toBe(200);
    expect(((await repeated.json()) as { created: boolean }).created).toBe(
      false,
    );
    expect(
      (await publish({ ...entry, markdown: "Conteúdo alterado" })).status,
    ).toBe(409);
    expect(
      (
        await publish({
          ...entry,
          image: { alt: "x", url: "http://insecure.example/photo" },
        })
      ).status,
    ).toBe(400);
    expect(
      sqlite.prepare("SELECT count(*) AS count FROM memories").get()!.count,
    ).toBe(1);

    expect(
      (await worker.fetch(new Request(origin + saved.textUrl), env)).status,
    ).toBe(401);
    const login = await worker.fetch(
      new Request(origin + "/auth/login", {
        method: "POST",
        headers: { origin },
        body: "password=test-password",
      }),
      env,
    );
    expect(login.status).toBe(303);
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    const txt = await worker.fetch(
      new Request(origin + saved.textUrl, { headers: { cookie } }),
      env,
    );
    expect(txt.status).toBe(200);
    expect(txt.headers.get("content-disposition")).toContain(
      "jardim-2026-12-02-evening.txt",
    );
    expect(await txt.text()).toContain("### Música do dia");

    const feed = await worker.fetch(
      new Request(origin + "/v1/memories", { headers: { cookie } }),
      env,
    );
    const data = (await feed.json()) as {
      memories: { id: string; body: string }[];
    };
    expect(data.memories[0].id).toBe(saved.id);
    expect(data.memories[0].body).toContain(
      "[anexo:4499a9ba-1519-48f0-92de-ceab39ff7c71]",
    );
  } finally {
    sqlite.close();
  }
});

test("manhã e noite têm IDs separados e datas corretas em Brasília", async () => {
  const { binding: DB, sqlite } = createTestDatabase();
  const origin = "https://jardim.migos.club";
  const env = {
    DB,
    JARDIM_PASSWORD: "test-password",
    JARDIM_AUTOMATION_TOKEN: "example-service-token",
  } as unknown as Env;
  try {
    const post = async (period: "morning" | "evening") =>
      worker.fetch(
        new Request(origin + "/v2/diary/automated/2026-12-02/" + period, {
          method: "PUT",
          headers: { Authorization: "Bearer example-service-token" },
          body: JSON.stringify({
            title: period,
            markdown: "Registro confirmado.",
          }),
        }),
        env,
      );
    expect((await post("morning")).status).toBe(201);
    expect((await post("evening")).status).toBe(201);
    expect((await post("morning")).status).toBe(200);
    const rows = sqlite
      .prepare("SELECT created_at FROM memories ORDER BY created_at")
      .all();
    expect(rows).toEqual([
      { created_at: "2026-12-02T11:00:00.000Z" },
      { created_at: "2026-12-03T02:30:00.000Z" },
    ]);
  } finally {
    sqlite.close();
  }
});

test("publicação automática falha fechada sem secret no Worker", async () => {
  const { binding: DB, sqlite } = createTestDatabase();
  try {
    const response = await worker.fetch(
      new Request(
        "https://jardim.migos.club/v2/diary/automated/2026-12-02/morning",
        {
          method: "PUT",
          body: JSON.stringify({
            title: "Sementes do dia",
            markdown: "Planejamento",
          }),
        },
      ),
      { DB, JARDIM_PASSWORD: "test-password" } as unknown as Env,
    );
    expect(response.status).toBe(503);
  } finally {
    sqlite.close();
  }
});
