import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  musicDB,
  saveListening,
  type LocalListening,
} from "./music-insights-local";
import {
  acousticCandidates,
  enqueueAcousticTracks,
  retryFailedAcousticTracks,
  runAcousticBatch,
  setAcousticQueueEnabled,
} from "./harmonia-enrichment";
import type { AcousticBatchResponse } from "@rodkisten/jardim-contracts";

const time = "2026-12-11T20:40:00.000Z";
const id = "1234567890123456789012";
const other = "abcdefghijklmnopqrstuv";
const track = (spotifyId: string) => "spotify:track:" + spotifyId;
const row = (spotifyId: string, playId = spotifyId): LocalListening => ({
  id: playId,
  trackId: track(spotifyId),
  title: "Title",
  artist: "Artist",
  artistIds: ["a"],
  source: "playback",
  occurredAt: time,
  localDate: "2026-12-11",
});
const ok = (spotifyId = id): AcousticBatchResponse => ({
  status: "ok",
  observedAt: time,
  tracks: [{ spotifyId, measurements: [{ dimension: "energy", value: 0 }] }],
});
async function prepare(rows = [row(id), row(other)]) {
  await musicDB.open();
  for (const play of rows) await saveListening(play);
  await setAcousticQueueEnabled(true);
  await enqueueAcousticTracks(acousticCandidates(rows));
}
afterEach(async () => {
  await musicDB.delete();
});

describe("persistent acoustic queue", () => {
  it("deduplicates and prioritizes exact tracks, ignores references and name-based IDs", () => {
    expect(
      acousticCandidates([
        row(id),
        row(id),
        row(id, "second"),
        row(other),
        { ...row(other, "ref"), source: "reference" },
        { ...row(id, "manual"), trackId: "manual-title" },
      ]),
    ).toEqual([
      { trackId: track(id), priority: 2 },
      { trackId: track(other), priority: 1 },
    ]);
  });
  it("does not enqueue or request without explicit opt-in, preserves migration data", async () => {
    const v3 = new Dexie("jardim-insights-local");
    v3.version(3).stores({
      listening: "id,trackId,localDate,occurredAt,*artistIds",
      syncCheckpoints: "provider",
      acousticFeatures: "id,trackId,dimension",
    });
    await v3.table("listening").put(row(id));
    await v3
      .table("syncCheckpoints")
      .put({ provider: "spotify", complete: true, updatedAt: time });
    await v3
      .table("acousticFeatures")
      .put({ id: "existing", trackId: track(id), dimension: "bpm", value: 60 });
    v3.close();
    await musicDB.open();
    const lookup = vi.fn(async () => ok());
    await enqueueAcousticTracks(acousticCandidates([row(id)]));
    expect(await musicDB.acousticQueue.count()).toBe(0);
    expect(await runAcousticBatch(lookup)).toBe(false);
    expect(lookup).not.toHaveBeenCalled();
    expect(await musicDB.listening.get(id)).toMatchObject(row(id));
    expect(await musicDB.syncCheckpoints.get("spotify")).toMatchObject({
      complete: true,
    });
    expect(await musicDB.acousticFeatures.get("existing")).toMatchObject({
      value: 60,
    });
  });
  it("leases a prioritized batch across concurrent calls and keeps completed/missing states on replay", async () => {
    await prepare([row(id), row(id, "second"), row(other)]);
    let resolve!: (value: AcousticBatchResponse) => void;
    const lookup = vi.fn(
      () =>
        new Promise<AcousticBatchResponse>((r) => {
          resolve = r;
        }),
    );
    const first = runAcousticBatch(lookup, () => 1000);
    await vi.waitFor(() => expect(lookup).toHaveBeenCalledWith([id, other]));
    expect(await runAcousticBatch(lookup, () => 1000)).toBe(false);
    resolve(ok());
    expect(await first).toBe(true);
    expect(await musicDB.acousticQueue.get(track(id))).toMatchObject({
      state: "done",
    });
    expect(await musicDB.acousticQueue.get(track(other))).toMatchObject({
      state: "missing",
    });
    expect(await musicDB.acousticFeatures.toArray()).toMatchObject([
      { trackId: track(id), value: 0, provider: "reccobeats" },
    ]);
    expect((await musicDB.acousticFeatures.toArray())[0].model).toBeUndefined();
    await enqueueAcousticTracks(acousticCandidates([row(id), row(other)]));
    expect(await runAcousticBatch(lookup, () => 10_000)).toBe(false);
    expect(lookup).toHaveBeenCalledTimes(1);
  });
  it("honors persisted provider cooldowns and stops after bounded retries", async () => {
    await prepare([row(id)]);
    let now = 1000;
    const lookup = vi.fn(async (): Promise<AcousticBatchResponse> => ({
      status: "retry",
      retryAt: now + 90_000,
    }));
    expect(await runAcousticBatch(lookup, () => now)).toBe(true);
    now = 80_000;
    expect(await runAcousticBatch(lookup, () => now)).toBe(false);
    now = 100_000;
    await runAcousticBatch(lookup, () => now);
    now = 220_000;
    await runAcousticBatch(lookup, () => now);
    expect((await musicDB.acousticQueue.get(track(id)))?.state).toBe("failed");
    expect(lookup).toHaveBeenCalledTimes(3);
    await retryFailedAcousticTracks();
    expect(await musicDB.acousticQueue.get(track(id))).toMatchObject({
      state: "pending",
      attempts: 0,
    });
    expect(await runAcousticBatch(lookup, () => now)).toBe(false);
  });
  it("pauses on blocked provider or session rather than retrying indefinitely", async () => {
    await prepare([row(id)]);
    await runAcousticBatch(
      async () => ({ status: "blocked" }),
      () => 1000,
    );
    expect(await musicDB.acousticQueueState.get("reccobeats")).toMatchObject({
      enabled: false,
      notice: "blocked",
    });
    const lookup = vi.fn(async () => ok());
    expect(await runAcousticBatch(lookup, () => 10_000)).toBe(false);
    expect(lookup).not.toHaveBeenCalled();
  });
  it("limits batches to ten and rejects an expired lease response after a new claim", async () => {
    const rows = Array.from({ length: 12 }, (_, index) =>
      row(String(index).padStart(22, "0")),
    );
    await prepare(rows);
    let resolve!: (value: AcousticBatchResponse) => void;
    const old = vi.fn(
      (_ids: string[]) =>
        new Promise<AcousticBatchResponse>((r) => {
          resolve = r;
        }),
    );
    const first = runAcousticBatch(old, () => 1000);
    await vi.waitFor(() => expect(old).toHaveBeenCalledTimes(1));
    expect(old.mock.calls[0]).toHaveLength(1);
    const staleIds = old.mock.calls[0][0];
    expect(staleIds).toHaveLength(10);
    const latest = vi.fn(async (ids: string[]) => ok(ids[0]));
    await runAcousticBatch(latest, () => 50_000);
    resolve(ok(staleIds[1]));
    await first;
    const features = await musicDB.acousticFeatures.toArray();
    expect(features).toHaveLength(1);
    expect(features[0].trackId).toBe(track(latest.mock.calls[0][0][0]));
    expect(
      await musicDB.acousticQueue.where("state").equals("pending").count(),
    ).toBe(2);
  });
  it("pauses new requests while safely completing an in-flight batch", async () => {
    await prepare();
    let resolve!: (value: AcousticBatchResponse) => void;
    const lookup = vi.fn(
      () =>
        new Promise<AcousticBatchResponse>((r) => {
          resolve = r;
        }),
    );
    const first = runAcousticBatch(lookup, () => 1000);
    await vi.waitFor(() => expect(lookup).toHaveBeenCalledTimes(1));
    await setAcousticQueueEnabled(false);
    resolve(ok());
    await first;
    expect(await musicDB.acousticQueueState.get("reccobeats")).toMatchObject({
      enabled: false,
    });
    expect(await runAcousticBatch(lookup, () => 100_000)).toBe(false);
  });
  it("does not transmit locally deleted tracks and rejects mismatched responses", async () => {
    await prepare();
    await musicDB.listening.delete(other);
    const lookup = vi.fn(async () => ok(other));
    await runAcousticBatch(lookup, () => 1000);
    expect(lookup).toHaveBeenCalledWith([id]);
    expect(await musicDB.acousticQueue.get(track(other))).toBeUndefined();
    expect(await musicDB.acousticFeatures.count()).toBe(0);
    expect(await musicDB.acousticQueue.get(track(id))).toMatchObject({
      state: "pending",
      attempts: 1,
    });
  });
});
