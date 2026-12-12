import { expect, test } from "vitest";
import { parseTakeoutJson } from "../packages/capture/src/takeout";

const time = "2025-01-01T12:34:56.000Z";
test("normalizes exported searches and watched videos without tracking parameters", () => {
  const result = parseTakeoutJson(
    JSON.stringify([
      {
        title: "Searched for TypeScript",
        time,
        products: ["Search"],
        titleUrl: "https://www.google.com/search?q=typescript",
      },
      {
        title: "Watched example",
        time,
        products: ["YouTube"],
        titleUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=private",
      },
      { title: "Searched for music", time, header: "YouTube" },
      { title: "Invalid" },
    ]),
  );
  expect(result.skipped).toBe(1);
  expect(result.events.map((event) => event.source)).toEqual([
    "google_my_activity",
    "youtube_history",
    "youtube_history",
  ]);
  expect(result.events[0].url).toBe("https://www.google.com/search");
  expect(result.events[1].url).toBe(
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  );
  expect(result.events[2].observedAt).toBe(time);
});
test("rejects invalid dates and unsafe URLs", () => {
  const result = parseTakeoutJson(
    JSON.stringify([
      {
        title: "Visit",
        time,
        header: "Chrome",
        titleUrl: "https://secret@example.org/",
      },
      { title: "Future", time: "2099-01-01T00:00:00Z", header: "Chrome" },
    ]),
  );
  expect(result.skipped).toBe(1);
  expect(result.events[0].url).toBe("https://myactivity.google.com/myactivity");
  expect(() => parseTakeoutJson("{}")).toThrow();
});
