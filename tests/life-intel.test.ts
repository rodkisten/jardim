import { describe, expect, it } from "vitest";
import type { LifeEntry, LifeContext } from "@rodkisten/jardim-contracts/life";
import {
  FakeEmbeddingProvider,
  FakeLanguageProvider,
  fingerprint,
  searchQuerySchema,
} from "../apps/web/src/features/life/intelligence/foundation";
import {
  documentFragments,
  projectEntry,
} from "../apps/web/src/features/life/intelligence/projection";
import {
  OfflineLifeSearch,
  reciprocalRankFusion,
} from "../apps/web/src/features/life/intelligence/offline-search";

const first = "00000000-0000-4000-8000-000000000001";
const second = "00000000-0000-4000-8000-000000000002";
const contextId = "00000000-0000-4000-8000-000000000003";
const unknown = {
  precision: "unknown",
  value: "",
  end: "",
  approximate: false,
} as const;

function entry(overrides: Partial<LifeEntry> = {}): LifeEntry {
  return {
    id: first,
    kind: "event",
    original: "Recordação",
    title: "Viagem",
    narrative: "",
    temporal: unknown,
    createdAt: 10,
    updatedAt: 20,
    ...overrides,
  };
}

describe("LIFE.INTEL foundation", () => {
  it("validates queries and produces deterministic fake vectors", async () => {
    expect(searchQuerySchema.safeParse({ text: "x", limit: 0 }).success).toBe(
      false,
    );
    const fake = new FakeEmbeddingProvider();
    expect(await fake.embed("São Paulo")).toEqual(
      await fake.embed("São Paulo"),
    );
    expect((await fake.embed("São Paulo")).values).toHaveLength(8);
    const controller = new AbortController();
    controller.abort();
    await expect(fake.embed("", controller.signal)).rejects.toThrow();
    expect(fingerprint("a")).not.toBe(fingerprint("b"));
  });

  it("indexes structural text but not media attrs or link targets", () => {
    const parts = documentFragments({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "São",
              marks: [{ type: "link", attrs: { href: "secret" } }],
            },
            { type: "text", text: " Paulo" },
          ],
        },
        { type: "jardimMedia", attrs: { src: "private-file" } },
      ],
    });
    expect(parts).toEqual([
      {
        source: "document",
        path: "doc.0",
        offset: 0,
        text: "São Paulo",
      },
    ]);
  });

  it("ignores unrelated investigation metadata and timestamps", () => {
    const before = projectEntry(entry(), new Map());
    const after = projectEntry(entry({ updatedAt: 22 }), new Map());
    expect(before.signature).toBe(after.signature);
  });
});

describe("LIFE.INTEL offline search", () => {
  it("folds accents, ranks and returns evidence from the current source", async () => {
    const index = new OfflineLifeSearch();
    index.reconcile([entry({ narrative: "Passeio em São Paulo" })], []);
    const hits = index.search({ text: "sao paulo" });
    expect(hits.map((hit) => hit.entryId)).toEqual([first]);
    expect(hits[0]?.evidence[0]?.text).toBe("Passeio em São Paulo");
    expect(
      await new FakeLanguageProvider().generate(hits[0]!.evidence),
    ).toContain("São Paulo");
    expect(index.search({ text: "inexistente" })).toEqual([]);
    expect(index.search({ text: "" })).toEqual([]);
  });

  it("removes edited, renamed and deleted sources without relying on updatedAt", () => {
    const index = new OfflineLifeSearch();
    const memory = entry({ contextIds: [contextId], narrative: "antigo" });
    const context: LifeContext = {
      id: contextId,
      kind: "person",
      name: "Caetano",
      temporal: unknown,
    };
    index.reconcile([memory], [context]);
    expect(index.search({ text: "caetano" })).toHaveLength(1);
    index.reconcile(
      [{ ...memory, narrative: "novo" }],
      [{ ...context, name: "João" }],
    );
    expect(index.search({ text: "antigo" })).toEqual([]);
    expect(index.search({ text: "caetano" })).toEqual([]);
    expect(index.search({ text: "joao" })).toHaveLength(1);
    index.reconcile([memory], []);
    expect(index.search({ text: "joao" })).toEqual([]);
    index.reconcile([], []);
    expect(index.search({ text: "antigo" })).toEqual([]);
    index.clear();
    expect(index.search({ text: "viagem" })).toEqual([]);
  });

  it("uses temporal rank only for lexical candidates and excludes anchor", () => {
    const index = new OfflineLifeSearch();
    index.reconcile(
      [
        entry({ temporal: { ...unknown, precision: "year", value: "2020" } }),
        entry({ id: second, title: "Viagem", temporal: unknown }),
      ],
      [],
    );
    expect(index.search({ text: "viagem" })[0]?.entryId).toBe(first);
    expect(
      index
        .search({ text: "viagem", anchorId: first })
        .map((hit) => hit.entryId),
    ).toEqual([second]);
    expect(index.search({ text: "ausente" })).toEqual([]);
  });

  it("fuses ranks without counting duplicate ids twice", () => {
    const scores = reciprocalRankFusion([
      { ids: [first, first, second], weight: 1 },
      { ids: [second], weight: 1 },
    ]);
    expect(scores[0]?.[0]).toBe(second);
    expect(scores[1]?.[1]).toBeCloseTo(1 / 61);
  });
});
