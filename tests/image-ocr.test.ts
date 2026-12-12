import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import {
  ImageOcrIndex,
  imageReferences,
  indexedMemoryText,
  normalizeOcrText,
  processOcrJob,
  reconcileOcrJobs,
} from "../apps/web/src/utils/image-ocr-index";

const id = "01234567-89ab-4cde-8fab-0123456789ab";
const second = "01234567-89ab-4cde-8fab-0123456789ac";
const memory = {
  id: "note",
  body: "[anexo:" + id + "] ![Anexo](jardim-media:" + second + "?width=50)",
  richDocument: {
    type: "doc",
    content: [{ type: "jardimMedia", attrs: { id } }],
  },
};
const fixture = new Blob(["fixture"], { type: "image/png" });
const open = () => new ImageOcrIndex("ocr-test-" + crypto.randomUUID());

test("discovers legacy, Markdown and rich-document media references once", () => {
  expect(imageReferences(memory)).toEqual([id, second]);
  expect(
    imageReferences({ id: "note", body: "![Anexo](jardim-media:invalid)" }),
  ).toEqual([]);
});

test("indexes committed OCR, persists across reopen and excludes removed memories", async () => {
  const index = open();
  try {
    await reconcileOcrJobs(index, [memory]);
    await reconcileOcrJobs(index, [memory]);
    expect(await index.jobs.count()).toBe(2);
    await processOcrJob(
      index,
      async () => fixture,
      async () => "  São Paulo\n2026  ",
      100,
    );
    index.close();
    await index.open();
    expect(
      normalizeOcrText(
        indexedMemoryText([memory], await index.jobs.toArray()).get(memory.id)!,
      ),
    ).toBe("sao paulo 2026");
    await processOcrJob(
      index,
      async () => "unsupported",
      async () => {
        throw Error("must not recognize");
      },
      100,
    );
    expect((await index.jobs.get(second))?.state).toBe("unsupported");
    await reconcileOcrJobs(index, []);
    expect(await index.jobs.count()).toBe(0);
  } finally {
    await index.delete();
  }
});

test("two tabs cannot claim the same image and deleted transcripts cannot resurrect", async () => {
  const index = open();
  try {
    await reconcileOcrJobs(index, [{ ...memory, body: "[anexo:" + id + "]" }]);
    let release!: (text: string) => void;
    let started!: () => void;
    const recognizing = new Promise<void>((resolve) => {
      started = resolve;
    });
    const first = processOcrJob(
      index,
      async () => fixture,
      () => {
        started();
        return new Promise<string>((resolve) => {
          release = resolve;
        });
      },
      100,
    );
    await recognizing;
    expect(
      await processOcrJob(
        index,
        async () => fixture,
        async () => "duplicated",
        100,
      ),
    ).toBe(false);
    await reconcileOcrJobs(index, []);
    release("stale");
    await first;
    expect(await index.jobs.count()).toBe(0);
  } finally {
    await index.delete();
  }
});

test("missing media is retried without spending attempts; failures are bounded", async () => {
  const index = open();
  try {
    await reconcileOcrJobs(index, [{ ...memory, body: "[anexo:" + id + "]" }]);
    await processOcrJob(
      index,
      async () => null,
      async () => "",
      100,
    );
    expect(await index.jobs.get(id)).toMatchObject({
      state: "pending",
      attempts: 0,
      nextAt: 60100,
    });
    expect(
      await processOcrJob(
        index,
        async () => fixture,
        async () => "",
        101,
      ),
    ).toBe(false);
    for (let attempt = 0; attempt < 3; attempt++) {
      const row = (await index.jobs.get(id))!;
      await processOcrJob(
        index,
        async () => fixture,
        async () => {
          throw Error("OCR failure");
        },
        row.nextAt,
      );
    }
    expect(await index.jobs.get(id)).toMatchObject({
      state: "failed",
      attempts: 3,
    });
  } finally {
    await index.delete();
  }
});
