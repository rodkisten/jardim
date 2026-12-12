import { expect, test } from "vitest";
import {
  parseMediaCsv,
  parseMediaExport,
} from "../packages/capture/src/media-csv";

test("parses BOM, CRLF, quoted commas, escaped quotes and multiline fields", () => {
  expect(
    parseMediaCsv('\uFEFFTitle,Date\r\n"A, ""B""\nC",2026-01-01\r\n'),
  ).toEqual([
    ["Title", "Date"],
    ['A, "B"\nC', "2026-01-01"],
  ]);
  expect(() => parseMediaCsv('"unfinished')).toThrow();
});

test("normalizes IMDb ratings and ignores invalid IDs", () => {
  expect(
    parseMediaExport(
      "Const,Your Rating,Date Rated,Title\ntt1234567,9,2026-01-01,Example\ninvalid,7,2026-01-01,Other",
      "imdb",
    ),
  ).toEqual([
    {
      provider: "imdb",
      title: "Example",
      date: "2026-01-01",
      externalId: "tt1234567",
      kind: "rating",
      rating: 9,
      observedAt: "2026-01-01T12:00:00.000Z",
      isPotentiallyTruncated: false,
    },
  ]);
});

test("normalizes IMDb lists and Netflix viewing history", () => {
  expect(
    parseMediaExport(
      "Const,Created,Title\ntt1234567,2026-01-01,Example",
      "imdb",
    )[0].kind,
  ).toBe("list");
  expect(
    parseMediaExport('Title,Date\n"Series, Episode 1",12/1/26', "netflix"),
  ).toEqual([
    {
      provider: "netflix",
      title: "Series, Episode 1",
      date: "2026-01-12",
      kind: "view",
      observedAt: "2026-01-12T12:00:00.000Z",
      isPotentiallyTruncated: false,
    },
  ]);
  expect(() =>
    parseMediaExport("Unknown,Date\nExample,2026-01-01", "netflix"),
  ).toThrow();
});

test("preserves IMDb list entries with optional personal ratings", () => {
  const records = parseMediaExport(
    "Const,Created,Title,Your Rating,Date Rated\ntt1234567,2020-01-01,Unrated,,\ntt1234568,2020-01-02,Rated,9,2021-01-01",
    "imdb",
  );
  expect(records).toHaveLength(2);
  expect(records[0]).toMatchObject({
    kind: "list",
    date: "2020-01-02",
    rating: 9,
  });
  expect(records[1]).toMatchObject({ kind: "list", date: "2020-01-01" });
  expect(records[1].rating).toBeUndefined();
});

test("preserves rich IMDb list metadata without conflating rating and creation dates", () => {
  const [record] = parseMediaExport(
    'Const,Created,Title,Original Title,Title Type,IMDb Rating,Runtime (mins),Year,Genres,Num Votes,Release Date,Directors,Your Rating,Date Rated\ntt1234567,2020-01-01,Example,Original,Movie,8.2,120,2019,"Drama, Comedy",100,2019-01-01,Director,9,2021-01-01',
    "imdb",
  );
  expect(record.rating).toBe(9);
  expect(record.metadata).toEqual({
    originalTitle: "Original",
    titleType: "Movie",
    imdbRating: 8.2,
    runtimeMinutes: 120,
    year: 2019,
    genres: ["Drama", "Comedy"],
    votes: 100,
    releaseDate: "2019-01-01",
    directors: ["Director"],
    addedDate: "2020-01-01",
    ratedDate: "2021-01-01",
  });
});
