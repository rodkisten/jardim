import { expect, test } from "vitest";
import type { Memory } from "@rodkisten/jardim-contracts";
import {
  isRealNote,
  selectNoteNavigation,
} from "../apps/web/src/utils/note-navigation";

const note = (
  id: string,
  day: number,
  body = "Uma nota",
  tags: string[] = [],
): Memory => ({
  id,
  title: id,
  body,
  tags,
  createdAt: `2026-12-${String(day).padStart(2, "0")}T12:00:00Z`,
});
const track = "https://open.spotify.com/track/" + "a".repeat(22);
const rows = [
  note("latest", 12),
  note("activity:google", 11, "Busca", ["google"]),
  note(
    "spotify-sync",
    10,
    "Artista\nOuvida em: 2026-12-10T12:00:00Z\n" + track,
    ["spotify", "música"],
  ),
  note("current", 9, "Minhas impressões\n" + track, ["spotify"]),
  note(
    "legacy-youtube",
    8,
    "Vídeo observado no YouTube\nhttps://www.youtube.com/watch?v=abcdefghijk",
    ["youtube", "captura"],
  ),
  note(
    "spotify-import",
    7,
    "Artista\nReprodução registrada: 2026-12-07T12:00:00Z\n" +
      track +
      "\nFonte: exportação Spotify",
    ["spotify"],
  ),
  note("legacy-google", 6, "Busca", ["google", "captura"]),
  note("oldest", 5, "Minhas notas sobre Google", ["google"]),
];

test("only genuine notes appear in neighbors and counts", () => {
  const result = selectNoteNavigation(rows, "current", {}, "UTC");
  expect(result.memories.map((entry) => entry.id)).toEqual([
    "latest",
    "current",
    "oldest",
  ]);
  expect(result.index).toBe(1);
  expect(result.newer?.id).toBe("latest");
  expect(result.older?.id).toBe("oldest");
});
test("preserves oldest-first order and excludes activities in fallback contexts", () => {
  const result = selectNoteNavigation(
    rows,
    "current",
    { source: "google", sort: "oldest" },
    "UTC",
  );
  expect(result.memories.map((entry) => entry.id)).toEqual([
    "oldest",
    "current",
    "latest",
  ]);
  expect(result.newer?.id).toBe("oldest");
  expect(result.older?.id).toBe("latest");
});
test("activity details never acquire note neighbors; manual media notes remain", () => {
  const result = selectNoteNavigation(rows, "spotify-sync", {}, "UTC");
  expect(result.index).toBe(-1);
  expect(result.newer).toBeUndefined();
  expect(result.older).toBeUndefined();
  expect(isRealNote(rows[3]!)).toBe(true);
  expect(isRealNote(rows[7]!)).toBe(true);
  expect(
    selectNoteNavigation(
      rows,
      "current",
      { source: "spotify" },
      "UTC",
    ).memories.map((entry) => entry.id),
  ).toEqual(["current"]);
});
