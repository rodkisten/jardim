import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { searchLibrary } from "../apps/api/src/library-search";

test("finds both collections, folds accents, and preserves edition and owner", async () => {
  const sqlite = new DatabaseSync(":memory:");
  try {
    sqlite.exec(
      readFileSync("infra/cloudflare/migrations/0103_scriptorium.sql", "utf8"),
    );
    sqlite.exec(
      readFileSync(
        "infra/cloudflare/migrations/0104_scriptorium_bible_index.sql",
        "utf8",
      ),
    );
    sqlite.exec(`
      INSERT INTO scriptorium_works VALUES
        ('work-book','personal','Confissões','book'),
        ('work-bible','personal','Bíblia','bible'),
        ('other','other','Privado','book');
      INSERT INTO scriptorium_editions(id,owner_id,work_id,label,source_sha256,source_key) VALUES
        ('edition-book','personal','work-book','Português','a','a'),
        ('edition-bible','personal','work-bible','Jerusalém','b','b'),
        ('edition-other','other','other','Privado','c','c');
      INSERT INTO scriptorium_units(id,owner_id,edition_id,reference,ordinal,body) VALUES
        (1,'personal','edition-book','Capítulo 1',8,'Uma reflexão sobre a misericórdia.'),
        (2,'personal','edition-bible','Página 10',19,'A misericórdia permanece.'),
        (3,'other','edition-other','Capítulo 2',0,'Misericórdia secreta.');
      INSERT INTO scriptorium_bible_references(id,owner_id,edition_id,book,chapter,verse) VALUES (1,'personal','edition-bible','Salmos',2,3);
      INSERT INTO scriptorium_bible_spans(owner_id,reference_id,unit_id,sequence,start_offset,end_offset) VALUES ('personal',1,2,0,0,24);
    `);
    const db = {
      prepare: (sql: string) => ({
        bind: (...params: string[]) => ({
          all: async () => ({ results: sqlite.prepare(sql).all(...params) }),
        }),
      }),
    } as unknown as D1Database;
    const results = await searchLibrary(
      db,
      "personal",
      new URL("https://example.test/search?q=misericordia"),
    );
    expect(results).toMatchObject([
      { source: "alexandria", editionId: "edition-book", ordinal: 8 },
      {
        source: "bible",
        editionId: "edition-bible",
        ordinal: 19,
        bible: { book: "Salmos", chapter: 2, verse: 3 },
      },
    ]);
    expect(results.every((hit) => hit.snippet.includes("misericórdia"))).toBe(
      true,
    );
    const reference = await searchLibrary(
      db,
      "personal",
      new URL("https://example.test/search?q=Sl+2%2C3"),
    );
    expect(reference).toMatchObject([
      {
        editionId: "edition-bible",
        bible: { book: "Salmos", chapter: 2, verse: 3 },
      },
    ]);
    const title = await searchLibrary(
      db,
      "personal",
      new URL("https://example.test/search?q=confissoes"),
    );
    expect(title).toMatchObject([{ editionId: "edition-book" }]);
  } finally {
    sqlite.close();
  }
});
