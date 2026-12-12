import { culturalLibrary } from "./library";

let active: Promise<number> | undefined;

async function uploadPending(allowed: () => boolean): Promise<number> {
  let sent = 0;
  while (allowed() && navigator.onLine) {
    const pending = await culturalLibrary.plays
      .where("syncState")
      .equals("pending")
      .limit(100)
      .toArray();
    if (!pending.length) break;
    const batch = pending.map(({ syncState: _state, ...play }) => play);
    while (
      batch.length > 1 &&
      new TextEncoder().encode(JSON.stringify(batch)).length > 524288
    )
      batch.pop();
    const response = await fetch("/v2/cultural-import", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(batch),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok)
      throw new Error("Cultural sync unavailable: " + response.status);
    const result: unknown = await response.json();
    const ids = (result as { acknowledged?: unknown } | null)?.acknowledged;
    if (
      !Array.isArray(ids) ||
      ids.length !== batch.length ||
      new Set(ids).size !== batch.length ||
      batch.some((play) => !ids.includes(play.id))
    )
      throw new Error("Invalid cultural acknowledgement");
    await culturalLibrary.transaction("rw", culturalLibrary.plays, async () => {
      for (const play of batch)
        await culturalLibrary.plays.update(play.id, { syncState: "synced" });
    });
    sent += batch.length;
  }
  return sent;
}

export function flushCulturalSync(
  allowed: () => boolean = () => true,
): Promise<number> {
  if (active) return active;
  const run = () => uploadPending(allowed);
  active = (
    navigator.locks
      ? navigator.locks.request("jardim-cultural-sync", run)
      : run()
  ).finally(() => {
    active = undefined;
  });
  return active;
}
