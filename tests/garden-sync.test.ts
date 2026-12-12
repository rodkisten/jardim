import "fake-indexeddb/auto";
import { SyncMutation } from "../apps/api/src/cloud-sync";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { syncDB } from "../apps/web/src/utils/cloud-sync";
import {
  gardenCollection,
  gardenFits,
  gardenMutation,
  legacyGardenDB,
  migrateGardenState,
  planGarden,
  reconcileGardenState,
  validGardenKey,
} from "../apps/web/src/utils/garden-sync";
import { resolveCloudConflict } from "../apps/web/src/utils/cloud-sync-conflicts";

const key = JSON.stringify([
  "79ea30a1-4ed6-44e0-887d-754f10d0262c",
  "checklist",
]);
const record = (values: Record<string, boolean | number>, revision = "1") => ({
  collection: gardenCollection,
  id: key,
  payload: { values },
  revision,
  deleted: false,
  updated_at: "2026-12-05T00:00:00Z",
});
beforeEach(async () => {
  vi.stubGlobal("navigator", {
    locks: { request: async (_name: string, cb: () => unknown) => cb() },
  });
  await Promise.all([
    syncDB.garden.clear(),
    syncDB.remote.clear(),
    syncDB.baseline.clear(),
    syncDB.outbox.clear(),
    syncDB.archive.clear(),
    legacyGardenDB.blocks.clear(),
  ]);
});
describe("Garden interaction sync", () => {
  it("copies legacy state without overwriting a newer local value", async () => {
    await legacyGardenDB.blocks.put({ key, values: { done: true } });
    await migrateGardenState();
    expect(await syncDB.garden.get(key)).toEqual({
      key,
      values: { done: true },
    });
    await syncDB.garden.put({ key, values: { done: false } });
    await migrateGardenState();
    expect((await syncDB.garden.get(key))?.values).toEqual({ done: false });
  });
  it("stages local edits with an unchanged baseline and keeps the local data on conflict", async () => {
    await syncDB.garden.put({ key, values: { done: true } });
    await syncDB.remote.put(record({ done: false }, "2"));
    await syncDB.baseline.put(record({ done: false }));
    await reconcileGardenState(() => true);
    const queued = await syncDB.outbox.toArray();
    expect(queued[0]).toMatchObject({
      id: key,
      expectedRevision: 1,
      payload: { values: { done: true } },
    });
    await syncDB.outbox.update(queued[0].key, { state: "conflict" });
    await reconcileGardenState(() => true);
    expect((await syncDB.garden.get(key))?.values).toEqual({ done: true });
    await syncDB.garden.put({ key, values: { done: true, count: 3 } });
    await resolveCloudConflict(queued[0].key, "2", "remote");
    expect((await syncDB.garden.get(key))?.values).toEqual({ done: false });
    expect(await syncDB.outbox.count()).toBe(0);
    expect(
      (await syncDB.archive.toArray()).some((x) =>
        JSON.stringify(x.payload).includes('"count":3'),
      ),
    ).toBe(true);
  });
  it("hydrates remote-only changes, skips invalid and stale states, honors consent", async () => {
    await syncDB.remote.put(record({ done: true }));
    await reconcileGardenState(() => false);
    expect(await syncDB.garden.count()).toBe(0);
    await reconcileGardenState(() => true);
    expect((await syncDB.garden.get(key))?.values).toEqual({ done: true });
    await syncDB.remote.put(record({ done: false }, "2"));
    await reconcileGardenState(() => true);
    expect((await syncDB.garden.get(key))?.values).toEqual({ done: false });
    expect(planGarden(undefined, record({}, "3"), record({}, "2"))).toBe(
      "skip",
    );
    expect(
      planGarden(undefined, undefined, {
        ...record({}),
        payload: { values: { done: [] } },
      }),
    ).toBe("skip");
  });
  it("does not stage oversized values or non-memory identities", () => {
    expect(validGardenKey(key)).toBe(true);
    expect(validGardenKey("preview")).toBe(false);
    expect(
      gardenFits(gardenMutation(key, { note: "🌱".repeat(20000) }, 0)),
    ).toBe(false);
  });
  it("stages edits made while an earlier version was awaiting acknowledgement", async () => {
    await syncDB.garden.put({ key, values: { count: 1 } });
    await reconcileGardenState(() => true);
    const queued = (await syncDB.outbox.toArray())[0];
    await syncDB.garden.put({ key, values: { count: 2 } });
    await syncDB.transaction(
      "rw",
      syncDB.outbox,
      syncDB.remote,
      syncDB.baseline,
      async () => {
        await syncDB.remote.put(record({ count: 1 }));
        await syncDB.baseline.put(record({ count: 1 }));
        await syncDB.outbox.delete(queued.key);
      },
    );
    await reconcileGardenState(() => true);
    expect((await syncDB.outbox.toArray())[0]).toMatchObject({
      expectedRevision: 1,
      payload: { values: { count: 2 } },
    });
  });
  it("validates the same card envelope on the server", () => {
    expect(
      SyncMutation.safeParse(gardenMutation(key, { done: true }, 0)).success,
    ).toBe(true);
    expect(
      SyncMutation.safeParse(gardenMutation("preview", { done: true }, 0))
        .success,
    ).toBe(false);
    expect(
      SyncMutation.safeParse({
        ...gardenMutation(key, {}, 0),
        payload: { values: { done: [] } },
      }).success,
    ).toBe(false);
  });
  it("uses expected revision zero for divergent legacy data rather than overwriting cloud history", () => {
    expect(
      planGarden(
        { key, values: { done: true } },
        undefined,
        record({ done: false }),
      ),
    ).toBe("stage");
  });
});
