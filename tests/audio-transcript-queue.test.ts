import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  claimAudioTranscript,
  enqueueStoredAudio,
  failAudioTranscript,
} from "../apps/api/src/audio-transcript-queue";

const first = "00000000-0000-4000-8000-000000000001";
const second = "00000000-0000-4000-8000-000000000002";
const digest = "a".repeat(64);

function fixture() {
  const db = new DatabaseSync(":memory:");
  for (const name of ["0109_audio_transcripts.sql", "0112_audio_transcript_jobs.sql"])
    db.exec(readFileSync("infra/cloudflare/migrations/" + name, "utf8"));
  type Param = string | number | null;
  const env = {
    DB: {
      prepare: (sql: string) => ({
        bind: (...params: Param[]) => ({
          first: async () => db.prepare(sql).get(...params) ?? null,
          run: async () => ({ meta: { changes: db.prepare(sql).run(...params).changes } }),
        }),
      }),
      batch: async (statements: { run: () => Promise<unknown> }[]) =>
        Promise.all(statements.map((statement) => statement.run())),
    },
  } as unknown as Env;
  
const object = {
  key: "audio.webm",
  version: "test-version",
  size: 10,
  etag: digest,
  httpEtag: `"${digest}"`,
  uploaded: new Date(0),
  storageClass: "Standard",
  checksums: {
    toJSON: () => ({}),
  },
  httpMetadata: {
    contentType: "audio/webm",
  },
  customMetadata: {
    sha256: digest,
  },
  writeHttpMetadata(headers: Headers) {
    headers.set("Content-Type", "audio/webm");
  },
} satisfies R2Object;
  
  return { db, env, object };
}

test("deduplicates jobs, bounds concurrency, and rejects stale leases", async () => {
  const { db, env, object } = fixture();
  try {
    expect((await enqueueStoredAudio(env, first, object, false, 1)).status).toBe(202);
    await enqueueStoredAudio(env, first, object, false, 2);
    const job = await claimAudioTranscript(env, 5);
    expect(job?.media_id).toBe(first);
    await enqueueStoredAudio(env, second, object, false, 6);
    expect(db.prepare("SELECT COUNT(*) AS n FROM audio_transcript_jobs").get()?.n).toBe(2);
    expect(await claimAudioTranscript(env, 6)).toBeNull();
    const resumed = await claimAudioTranscript(env, 300006);
    expect(resumed?.attempts).toBe(2);
    expect(resumed?.lease_token).not.toBe(job?.lease_token);
    await failAudioTranscript(env, job!, "asr_failed", true, 300007);
    expect(db.prepare("SELECT state FROM audio_transcript_jobs WHERE media_id=?").get(first)?.state).toBe("running");
    await failAudioTranscript(env, resumed!, "asr_failed", true, 300008);
    expect(db.prepare("SELECT state FROM audio_transcript_jobs WHERE media_id=?").get(first)?.state).toBe("failed");
    expect((await enqueueStoredAudio(env, first, object, true, 300009)).status).toBe(202);
    expect(db.prepare("SELECT attempts FROM audio_transcript_jobs WHERE media_id=?").get(first)?.attempts).toBe(0);
  } finally {
    db.close();
  }
});

test("does not requeue a persisted transcript or changed content", async () => {
  const { db, env, object } = fixture();
  try {
    db.prepare("INSERT INTO audio_transcripts VALUES(?,?,?,?,?)").run(first, digest, "faster-whisper", "pt", 1);
    expect(await (await enqueueStoredAudio(env, first, object)).json()).toEqual({ mediaId: first, state: "complete" });
    const changed = { ...object, customMetadata: { sha256: "b".repeat(64) } };
    expect((await enqueueStoredAudio(env, first, changed)).status).toBe(409);
    expect(await claimAudioTranscript(env)).toBeNull();
  } finally {
    db.close();
  }
});
