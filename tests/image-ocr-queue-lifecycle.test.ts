import { describe, expect, it, vi } from "vitest";
import { backfillImageOcr } from "../apps/api/src/image-ocr-backfill";
import { enqueueStoredImageOcr } from "../apps/api/src/image-ocr-queue";

const id = "5e2ca44f-3c7a-4feb-823b-3cee5fb8a2f3";
const image = {
  key: id,
  size: 200,
  httpMetadata: { contentType: "image/png" },
  customMetadata: { sha256: "a".repeat(64) },
} as unknown as R2Object;

function fixture() {
  const bind = vi.fn(() => ({ run: async () => ({}) }));
  const prepare = vi.fn((_sql: string) => ({
    bind,
    first: async () => ({ cursor: "prior", next_scan_at: 0, updated_at: 10 }),
  }));
  const batch = vi.fn(async () => []);
  const list = vi.fn(async () => ({
    objects: [image, { ...image, key: "original/" + id }],
    truncated: true,
    cursor: "next",
  }));
  const env = { DB: { prepare, batch }, MEDIA: { list } } as unknown as Env;
  return { env, prepare, bind, batch, list };
}

describe("OCR automatic discovery", () => {
  it("skips originals and stores a durable cursor after the attachment", async () => {
    const { env, list, batch, bind } = fixture();
    await backfillImageOcr(env, 100);
    expect(list).toHaveBeenCalledWith({
      limit: 50,
      cursor: "prior",
      include: ["httpMetadata", "customMetadata"],
    });
    expect(batch).toHaveBeenCalledTimes(1);
    expect(bind).toHaveBeenLastCalledWith("next", 100, 100, 10);
  });

  it("retry only resets failed jobs, leaving complete results intact", async () => {
    const { env, prepare } = fixture();
    expect((await enqueueStoredImageOcr(env, id, image, true)).status).toBe(
      202,
    );
    const statement = prepare.mock.calls[2]?.[0];
    expect(statement).toContain("state='failed'");
    expect(statement).not.toContain("state IN");
  });
});

describe("OCR persistence acknowledgement", () => {
  it("confirms a committed result when FTS triggers inflate D1 change counts", async () => {
    const { processImageOcr } =
      await import("../apps/api/src/image-ocr-worker");
    const token = crypto.randomUUID();
    let resultId = "";
    const prepare = vi.fn((sql: string) => ({
      bind: (...args: unknown[]) => {
        if (sql.startsWith("INSERT INTO image_ocr_results"))
          resultId = String(args[0]);
        return {
          run: async () => ({}),
          all: async () => ({ results: [{ media_id: id }] }),
          first: async () =>
            sql.startsWith("SELECT result_id")
              ? { result_id: resultId }
              : {
                  sha256: "a".repeat(64),
                  profile: "pt-v1",
                  attempts: 1,
                  lease_token: token,
                },
        };
      },
    }));
    const env = {
      DB: {
        prepare,
        batch: async () => [{ meta: { changes: 7 } }, { meta: { changes: 1 } }],
      },
      MEDIA: { get: async () => ({ ...image, body: new ReadableStream() }) },
    } as unknown as Env;
    const failure = vi.fn();
    expect(
      await processImageOcr(
        env,
        async () => ({
          schemaVersion: 1,
          engine: "tesseract",
          text: "Memória visual",
        }),
        failure,
      ),
    ).toBe(true);
    expect(failure).not.toHaveBeenCalled();
    expect(
      prepare.mock.calls.some(([sql]) => sql.startsWith("SELECT result_id")),
    ).toBe(true);
  });
});
