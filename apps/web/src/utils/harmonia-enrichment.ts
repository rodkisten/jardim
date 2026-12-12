import Dexie from "dexie";
import {
  acousticBatchResponse,
  ACOUSTIC_BATCH_SIZE,
  type AcousticBatchResponse,
} from "@rodkisten/jardim-contracts";
import { fetchProtocol } from "@rodkisten/jardim-local-db/transport";
import { musicDB, type LocalListening } from "./music-insights-local";
import { ingestAcousticFeatures } from "./harmonia-store";
import type {
  AcousticQueueEntry,
  AcousticQueueState,
} from "./harmonia-enrichment-types";

const provider = "reccobeats";
const intervalMs = 5000;
const retryMs = 60_000;
const maxAttempts = 3;
const leaseMs = 45_000;
const exactSpotifyId = /^spotify:track:([A-Za-z0-9]{22})$/;
const defaultState: AcousticQueueState = {
  id: provider,
  enabled: false,
  nextAt: 0,
};

export function acousticCandidates(rows: readonly LocalListening[]) {
  const priority = new Map<string, number>();
  const seen = new Set<string>();
  for (const row of rows) {
    if (
      row.source === "reference" ||
      seen.has(row.id) ||
      !exactSpotifyId.test(row.trackId)
    )
      continue;
    seen.add(row.id);
    priority.set(row.trackId, (priority.get(row.trackId) ?? 0) + 1);
  }
  return [...priority].map(([trackId, priority]) => ({ trackId, priority }));
}

export async function setAcousticQueueEnabled(enabled: boolean) {
  await musicDB.transaction("rw", musicDB.acousticQueueState, async () => {
    const current =
      (await musicDB.acousticQueueState.get(provider)) ?? defaultState;
    await musicDB.acousticQueueState.put({
      ...current,
      enabled,
      notice: enabled ? undefined : current.notice,
    });
  });
}

export async function enqueueAcousticTracks(
  candidates: readonly Pick<AcousticQueueEntry, "trackId" | "priority">[],
) {
  await musicDB.transaction(
    "rw",
    [musicDB.acousticQueue, musicDB.acousticQueueState],
    async () => {
      if (!(await musicDB.acousticQueueState.get(provider))?.enabled) return;
      const valid = candidates.filter((row) =>
        exactSpotifyId.test(row.trackId),
      );
      const existing = await musicDB.acousticQueue.bulkGet(
        valid.map((row) => row.trackId),
      );
      const additions = valid.flatMap((row, index): AcousticQueueEntry[] => {
        const prior = existing[index];
        if (!prior) return [{ ...row, state: "pending", attempts: 0 }];
        if (prior.state === "pending" && prior.priority !== row.priority)
          return [{ ...prior, priority: row.priority }];
        return [];
      });
      await musicDB.acousticQueue.bulkPut(additions);
    },
  );
}

export async function retryFailedAcousticTracks() {
  await musicDB.transaction(
    "rw",
    [musicDB.acousticQueue, musicDB.acousticQueueState],
    async () => {
      const state = await musicDB.acousticQueueState.get(provider);
      if (!state?.enabled || (state.lease && state.lease.until > Date.now()))
        return;
      await musicDB.acousticQueue
        .where("state")
        .equals("failed")
        .modify({ state: "pending", attempts: 0 });
    },
  );
}

type Claim = { token: string; entries: AcousticQueueEntry[] };
async function claimAcousticBatch(now: number): Promise<Claim | undefined> {
  return musicDB.transaction(
    "rw",
    [musicDB.acousticQueueState, musicDB.acousticQueue, musicDB.listening],
    async () => {
      const state = await musicDB.acousticQueueState.get(provider);
      if (
        !state?.enabled ||
        state.nextAt > now ||
        (state.lease && state.lease.until > now)
      )
        return;
      const pending = await musicDB.acousticQueue
        .where("[state+priority]")
        .between(
          ["pending", Dexie.minKey],
          ["pending", Dexie.maxKey],
          true,
          true,
        )
        .reverse()
        .limit(ACOUSTIC_BATCH_SIZE)
        .toArray();
      const entries: AcousticQueueEntry[] = [];
      for (const row of pending) {
        const known = await musicDB.listening
          .where("trackId")
          .equals(row.trackId)
          .and((play) => play.source !== "reference")
          .first();
        if (known && exactSpotifyId.test(row.trackId)) entries.push(row);
        else await musicDB.acousticQueue.delete(row.trackId);
      }
      if (!entries.length) return;
      const token = crypto.randomUUID();
      await musicDB.acousticQueueState.put({
        ...state,
        lease: { token, until: now + leaseMs },
      });
      return { token, entries };
    },
  );
}

type LookupResult = AcousticBatchResponse | { status: "session" };
export async function lookupAcousticBatch(
  ids: string[],
): Promise<LookupResult> {
  const response = await fetchProtocol(
    "/v2/music/acoustic-enrichment",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
      credentials: "same-origin",
    },
    fetch,
    20_000,
    64 * 1024,
  );
  if (response.status === 401 || response.status === 403)
    return { status: "session" };
  if (!response.ok) throw Error("Acoustic enrichment unavailable");
  return acousticBatchResponse.parse(await response.json());
}

async function finishAcousticBatch(
  claim: Claim,
  response: LookupResult,
  now: number,
) {
  await musicDB.transaction(
    "rw",
    [
      musicDB.acousticQueueState,
      musicDB.acousticQueue,
      musicDB.acousticFeatures,
      musicDB.listening,
    ],
    async () => {
      const state = await musicDB.acousticQueueState.get(provider);
      if (!state || state.lease?.token !== claim.token) return;
      const next: AcousticQueueState = {
        ...state,
        lease: undefined,
        nextAt: now + intervalMs,
        notice: undefined,
      };
      if (response.status === "blocked" || response.status === "session") {
        next.enabled = false;
        next.notice = response.status;
      } else if (response.status === "retry") {
        const attempts =
          Math.max(...claim.entries.map((row) => row.attempts)) + 1;
        next.nextAt = Math.max(
          response.retryAt,
          now + retryMs * 2 ** (attempts - 1),
        );
        next.notice = "retry";
        await musicDB.acousticQueue.bulkPut(
          claim.entries.map((row) => ({
            ...row,
            attempts: row.attempts + 1,
            state: row.attempts + 1 >= maxAttempts ? "failed" : "pending",
          })),
        );
      } else {
        const requested = new Set(claim.entries.map((row) => row.trackId));
        const measurements = response.tracks.flatMap((track) => {
          const trackId = "spotify:track:" + track.spotifyId;
          if (!requested.has(trackId))
            throw Error("Unexpected acoustic identity");
          return track.measurements.map((measurement) => ({
            ...measurement,
            trackId,
            provider,
            method: "analysis" as const,
            observedAt: response.observedAt,
            // ReccoBeats does not publish the acoustic model version. Do not invent one.
          }));
        });
        await ingestAcousticFeatures({
          format: "jardim-harmonia",
          version: 1,
          features: measurements,
        });
        const found = new Set(measurements.map((row) => row.trackId));
        await musicDB.acousticQueue.bulkPut(
          claim.entries.map((row) => ({
            ...row,
            state: found.has(row.trackId) ? "done" : "missing",
          })),
        );
      }
      await musicDB.acousticQueueState.put(next);
    },
  );
}

/** Lease and results are transactional; a late response from an expired lease cannot overwrite a new batch. */
export async function runAcousticBatch(
  lookup = lookupAcousticBatch,
  clock = Date.now,
) {
  const claim = await claimAcousticBatch(clock());
  if (!claim) return false;
  try {
    const response = await lookup(
      claim.entries.map((row) => exactSpotifyId.exec(row.trackId)![1]),
    );
    await finishAcousticBatch(claim, response, clock());
  } catch {
    await finishAcousticBatch(
      claim,
      { status: "retry", retryAt: clock() + retryMs },
      clock(),
    );
  }
  return true;
}
