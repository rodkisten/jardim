import { describe, expect, it, vi } from "vitest";
import { publishEntry, readPublication } from "./publications";

const entry = {
  operationId: "8f63c1da-7b8c-4c35-a2c8-5c8b08a33c91",
  createdAt: "2026-12-10T12:00:00.000Z",
  baseRevision: 0,
  title: "Publication",
  markdown: "# Hello",
};

function environment(row: unknown = null) {
  const first = vi.fn().mockResolvedValue(row);
  const bind = vi.fn().mockReturnValue({ first });
  const prepare = vi.fn().mockReturnValue({ bind });
  const batch = vi.fn();
  return {
    env: { DB: { prepare, batch } } as unknown as Env,
    prepare,
    bind,
    batch,
  };
}

describe("publications", () => {
  it("rejects malformed JSON before accessing storage", async () => {
    const { env, prepare } = environment();
    expect((await publishEntry(env, "test", "{")).status).toBe(400);
    expect(prepare).not.toHaveBeenCalled();
  });

  it("rejects invalid revisions and unknown properties", async () => {
    const { env, prepare } = environment();
    for (const input of [
      { ...entry, baseRevision: -1 },
      { ...entry, extra: true },
    ]) {
      expect(
        (await publishEntry(env, "test", JSON.stringify(input))).status,
      ).toBe(400);
    }
    expect(prepare).not.toHaveBeenCalled();
  });

  it("returns 404 for missing publications and uses stable IDs", async () => {
    const { env, bind } = environment();
    expect((await readPublication(env, "test")).status).toBe(404);
    await readPublication(env, "test");
    await readPublication(env, "other");
    expect(bind.mock.calls[0]).toEqual(bind.mock.calls[1]);
    expect(bind.mock.calls[0]).not.toEqual(bind.mock.calls[2]);
  });

  it("rejects deleted publications before mutation", async () => {
    const { env, batch } = environment({ deleted_at: entry.createdAt });
    expect(
      (await publishEntry(env, "test", JSON.stringify(entry))).status,
    ).toBe(409);
    expect(batch).not.toHaveBeenCalled();
  });
});
