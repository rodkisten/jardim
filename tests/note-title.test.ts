import { describe, expect, it } from "vitest";
import { resolveNoteTitle } from "../packages/contracts/src/note-title";

describe("optional note title", () => {
  it("preserves explicit titles", () =>
    expect(resolveNoteTitle("Manual", "# Outro")).toBe("Manual"));
  it("uses first H1 only", () =>
    expect(resolveNoteTitle("", "## Introdução\n# Primeiro\n# Segundo")).toBe(
      "Primeiro",
    ));
  it("leaves untitled notes empty", () =>
    expect(resolveNoteTitle("", "## Apenas H2")).toBe(""));
  it("ignores fenced examples", () =>
    expect(resolveNoteTitle("", "```garden\n# Falso\n```\n# Real")).toBe(
      "Real",
    ));
  it("reads rich headings", () =>
    expect(
      resolveNoteTitle("", "", {
        content: [
          { type: "heading", attrs: { level: 1 }, content: [{ text: "Real" }] },
        ],
      }),
    ).toBe("Real"));
});
