import { describe, expect, it } from "vitest";
import { githubRepository } from "./stack-key";

describe("GitHub history repository identity", () => {
  it("groups files, folders and repository pages together", () => {
    const urls = [
      "",
      "/tree/main/apps",
      "/tree/main/apps/userscript/src",
      "/blob/main/apps/userscript/src/main.ts",
      "/pull/42",
    ];
    expect(
      urls.map((path) =>
        githubRepository("https://github.com/rodkisten/jardim" + path),
      ),
    ).toEqual(urls.map(() => "rodkisten/jardim"));
  });
  it("does not group unrelated repositories or websites", () => {
    expect(githubRepository("https://github.com/rodkisten/orb")).toBe(
      "rodkisten/orb",
    );
    expect(
      githubRepository("https://example.com/rodkisten/jardim"),
    ).toBeUndefined();
    expect(
      githubRepository("https://github.com/settings/profile"),
    ).toBeUndefined();
  });
});
