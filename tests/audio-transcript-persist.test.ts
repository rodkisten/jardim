import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  parseAudioTranscript,
  persistAudioTranscript,
} from "../apps/api/src/audio-transcript-persist";

const media = "00000000-0000-4000-8000-000000000001";
const digest = "a".repeat(64);
const job = { media_id: media, sha256: digest, attempts: 1, lease_token: "lease" };
const payload = {
  schemaVersion: 1,
  engine: "faster-whisper",
  language: "pt",
  segments: [{ ordinal: 0, startMs: 0, endMs: 1000, body: "Olá jardim" }],
};

function fixture() {
  const sqlite = new DatabaseSync(":memory:");
  for (const name of ["0109_audio_transcripts.sql", "0112_audio_transcript_jobs.sql"])
    sqlite.exec(readFileSync("infra/cloudflare/migrations/" + name, "utf8"));
  sqlite.prepare(
    "INSERT INTO audio_transcript_jobs(media_id,sha256,state,attempts,lease_token,lease_until,updated_at) VALUES(?,?,'running',1,?,100,1)",
  ).run(media, digest, job.lease_token);
  type Param = string | number | null;
  const db = {
    prepare: (sql: string) => ({
      bind: (...params: Param[]) => ({
        run: () => ({ meta: { changes: sqlite.prepare(sql).run(...params).changes } }),
      }),
    }),
    batch: async (statements: { run: () => unknown }[]) => {
      sqlite.exec("BEGIN");
      try {
        const results = statements.map((statement) => statement.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
  return { sqlite, db };
}

test("writes segments, FTS and completion together; stale workers cannot overwrite", async () => {
  const { sqlite, db } = fixture();
  try {
    await persistAudioTranscript(db, job, payload, 10);
    expect(sqlite.prepare("SELECT state FROM audio_transcript_jobs").get()?.state).toBe("complete");
    expect(sqlite.prepare("SELECT body FROM audio_transcript_search WHERE audio_transcript_search MATCH ?").get("ola")?.body).toBe("Olá jardim");
    await expect(persistAudioTranscript(db, job, { ...payload, segments: [] }, 11)).rejects.toThrow("asr_lease_lost");
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM audio_transcript_segments").get()?.n).toBe(1);
  } finally {
    sqlite.close();
  }
});

test("expired or invalid results never write partial data", async () => {
  const { sqlite, db } = fixture();
  try {
    await expect(persistAudioTranscript(db, job, payload, 101)).rejects.toThrow("asr_lease_lost");
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM audio_transcripts").get()?.n).toBe(0);
    expect(() => parseAudioTranscript({ ...payload, segments: [{ ...payload.segments[0], endMs: 0 }] })).toThrow("asr_invalid_result");
    expect(() => parseAudioTranscript({ ...payload, segments: [{ ...payload.segments[0], ordinal: 2 }] })).toThrow("asr_invalid_result");
    await persistAudioTranscript(db, job, { ...payload, segments: [] }, 10);
    expect(sqlite.prepare("SELECT state FROM audio_transcript_jobs").get()?.state).toBe("complete");
  } finally {
    sqlite.close();
  }
});
