import { expect, it } from "vitest";
import { safeStackFrames } from "../apps/web/src/app/observability/stack";

it("keeps the generated asset URL for debug IDs without leaking query parameters", () => {
  const error = new Error("Invariant failed");
  error.stack = "render@https://jardim.migos.club/assets/index-abc.js?token=private:5:12\nother@https://other.example/assets/a.js:1:2";
  expect(safeStackFrames(error, "https://jardim.migos.club")).toEqual([
    {
      filename: "https://jardim.migos.club/assets/index-abc.js",
      abs_path: "https://jardim.migos.club/assets/index-abc.js",
      function: "render",
      lineno: 5,
      colno: 12,
      in_app: true,
    },
  ]);
});
