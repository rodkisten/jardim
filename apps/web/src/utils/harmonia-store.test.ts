import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";
import { musicDB, saveListening } from "./music-insights-local";
import { ingestAcousticFeatures } from "./harmonia-store";
import type { AcousticFeature } from "./harmonia-features";

const trackId = "spotify:track:1234567890123456789012";
const time = "2026-01-01T12:00:00.000Z";
const feature: AcousticFeature = {
  trackId,
  dimension: "energy",
  value: 0.4,
  provider: "example",
  model: "1",
  method: "analysis",
  observedAt: time,
};
const envelope = (...features: AcousticFeature[]) => ({
  format: "jardim-harmonia",
  version: 1,
  features,
});
const listening = {
  id: "one",
  trackId,
  title: "Title",
  artist: "Artist",
  artistIds: ["artist"],
  source: "playback" as const,
  occurredAt: time,
  localDate: "2026-01-01",
};

afterEach(async () => {
  await musicDB.delete();
});

describe("Harmonia storage", () => {
  it("upgrades existing v2 history and checkpoints without resetting data", async () => {
    const old = new Dexie("jardim-insights-local");
    old.version(2).stores({
      listening: "id,trackId,localDate,occurredAt,*artistIds",
      syncCheckpoints: "provider",
    });
    await old.table("listening").put(listening);
    await old
      .table("syncCheckpoints")
      .put({ provider: "spotify", complete: true, updatedAt: time });
    old.close();
    expect(await musicDB.listening.get("one")).toMatchObject(listening);
    expect(await musicDB.syncCheckpoints.get("spotify")).toMatchObject({
      complete: true,
    });
    expect(await musicDB.acousticFeatures.count()).toBe(0);
  });

  it("imports idempotently, preserves conflicting sources, rejects unknown identities and stale observations", async () => {
    await musicDB.open();
    await saveListening(listening);
    expect(await ingestAcousticFeatures(envelope(feature))).toMatchObject({
      stored: 1,
    });
    expect(await ingestAcousticFeatures(envelope(feature))).toMatchObject({
      unchanged: 1,
      stored: 0,
    });
    expect(
      await ingestAcousticFeatures(envelope({ ...feature, value: 0.8 })),
    ).toMatchObject({
      conflicts: 1,
      stored: 0,
    });
    expect(
      await ingestAcousticFeatures(
        envelope({
          ...feature,
          observedAt: "2025-01-01T00:00:00Z",
          value: 0.9,
        }),
      ),
    ).toMatchObject({ unchanged: 1 });
    expect(
      await ingestAcousticFeatures(
        envelope({ ...feature, trackId: "unknown" }),
      ),
    ).toMatchObject({ unknown: 1 });
    expect(
      await ingestAcousticFeatures(envelope({ ...feature, provider: "other" })),
    ).toMatchObject({ stored: 1 });
    expect(
      await ingestAcousticFeatures(
        envelope({
          ...feature,
          observedAt: "2026-02-01T00:00:00Z",
          value: 0.7,
        }),
      ),
    ).toMatchObject({ stored: 1 });
    expect(
      (await musicDB.acousticFeatures.toArray()).map((row) => row.value).sort(),
    ).toEqual([0.4, 0.7]);
  });

  it("rejects an invalid batch before making any changes", async () => {
    await musicDB.open();
    await saveListening(listening);
    await expect(
      ingestAcousticFeatures(envelope(feature, { ...feature, value: 2 })),
    ).rejects.toThrow();
    expect(await musicDB.acousticFeatures.count()).toBe(0);
  });
});
