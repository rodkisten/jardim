import { describe, expect, it } from "vitest";
import { scriptureRuns, runOffsets } from "./scriptorium-scripture";
import { editorialBlocks } from "./scriptorium-editorial";
import { sourceOffsets } from "./scriptorium-selection";

describe("Alexandria scripture runs", () => {
  it("recognizes the Portuguese references in the preface without changing source offsets", () => {
    const text =
      "A justiça volte para o juízo, (Sl 94,15) e alcance a paz. Deus concede graça aos humildes. (Tg 4,6) e (1Pd 5,5)";
    const runs = editorialBlocks(text).flatMap((block) =>
      scriptureRuns(text, block),
    );
    expect(runs.filter((run) => run.label).map((run) => run.label)).toEqual([
      "Sl 94,15",
      "Tg 4,6",
      "1Pd 5,5",
    ]);
    expect(runs.map((run) => text.slice(run.start, run.end)).join("")).toBe(
      text,
    );
    const reference = runs.find((run) => run.label === "Tg 4,6")!;
    const offsets = runOffsets(reference, [reference.start + 2]);
    expect(offsets).toEqual([
      reference.start,
      reference.start + 2,
      reference.end,
    ]);
    expect(
      sourceOffsets(text, text.slice(0, reference.start), reference.label!),
    ).toEqual({ start: reference.start, end: reference.end });
  });

  it("preserves repeated references, paragraphs, notes and punctuation", () => {
    const text =
      "Jo 3:16.\n\n[1] Jo 3:16 e 1Cor 13,4 – 7.\n\nVirgílio, Eneida, 6-854.";
    const runs = editorialBlocks(text).flatMap((block) =>
      scriptureRuns(text, block),
    );
    expect(runs.map((run) => text.slice(run.start, run.end)).join("")).toBe(
      text,
    );
    expect(runs.filter((run) => run.label).map((run) => run.label)).toEqual([
      "Jo 3:16",
      "Jo 3:16",
      "1Cor 13,4 – 7",
    ]);
  });
});
