import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { GardenDB } from "@rodkisten/jardim-local-db";
import { synchronizeDiary } from "@rodkisten/jardim-local-db/revisions";

test("original uploads survive retry without resending accepted files", async () => {
  const db = new GardenDB("originals-" + crypto.randomUUID());
  try {
    await db.plant({ title: "Foto", body: "Um dia", tags: [] }, [
      {
        blob: new Blob(["optimized"], { type: "image/webp" }),
        name: "small.webp",
        original: new Blob(["camera raw"], { type: "image/heic" }),
        originalName: "câmera.heic",
      },
    ]);
    const file = (await db.attachments.toArray())[0];
    const requests: string[] = [];
    const fetcher: typeof fetch = async (input, options) => {
      const path = String(input);
      requests.push(path);
      if (path === `/v2/media/${file.id}`)
        return Response.json(
          { id: file.id, size: file.blob.size, type: file.blob.type },
          { status: 201 },
        );
      if (path === `/v2/media/${file.id}/original`) {
        expect(new Headers(options?.headers).get("X-Media-Original-Name")).toBe(
          encodeURIComponent("câmera.heic"),
        );
        return Response.json(
          { id: file.id, size: file.original!.size, type: file.original!.type },
          { status: 201 },
        );
      }
      return new Response("retry", { status: 503 });
    };
    await expect(synchronizeDiary(db, fetcher)).rejects.toThrow();
    expect((await db.attachments.get(file.id))?.uploaded).toBe(1);
    expect((await db.attachments.get(file.id))?.originalUploaded).toBe(1);
    expect(requests.filter((v) => v.endsWith("/original"))).toHaveLength(1);
    await expect(synchronizeDiary(db, fetcher)).rejects.toThrow();
    expect(requests.filter((v) => v.endsWith("/original"))).toHaveLength(1);
    expect(requests.filter((v) => v === `/v2/media/${file.id}`)).toHaveLength(
      1,
    );
    expect(await db.outbox.count()).toBe(1);
  } finally {
    await db.delete();
  }
});
