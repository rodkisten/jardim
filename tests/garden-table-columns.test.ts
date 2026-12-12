import { describe, expect, it } from "vitest";
import { editTableColumns } from "../apps/web/src/features/garden-ui/table-columns";
import { updateGardenInlineField } from "../apps/web/src/features/garden-ui/inline-update";

describe("Garden table column edits", () => {
  it("moves the header and every matching cell atomically", () => {
    const block = {
      version: 1,
      id: "table",
      type: "table",
      columns: ["A", "B", "C"],
      rows: [
        ["1", "2", "3"],
        ["4", "5", "6"],
      ],
    } as const;
    const original = structuredClone({
      ...block,
      columns: [...block.columns],
      rows: block.rows.map((row) => [...row]),
    });
    const next = editTableColumns(original.columns, original.rows, {
      type: "move",
      from: 0,
      to: 2,
    });
    expect(next).toEqual({
      columns: ["B", "C", "A"],
      rows: [
        ["2", "3", "1"],
        ["5", "6", "4"],
      ],
    });
    expect(
      JSON.parse(updateGardenInlineField(original, "$tableColumns", next)!),
    ).toMatchObject(next!);
    expect(original.columns).toEqual(["A", "B", "C"]);
    expect(original.rows).toEqual([
      ["1", "2", "3"],
      ["4", "5", "6"],
    ]);
  });

  it("ignores invalid or identical positions and malformed tables", () => {
    expect(
      editTableColumns(["A"], [], { type: "move", from: 0, to: 0 }),
    ).toBeNull();
    expect(
      editTableColumns(["A", "B"], [["1", "2"]], {
        type: "move",
        from: -1,
        to: 1,
      }),
    ).toBeNull();
    expect(
      editTableColumns(["A", "B"], [["1"]], { type: "move", from: 0, to: 1 }),
    ).toBeNull();
    expect(
      editTableColumns(["A", "B"], [], { type: "remove", index: 0.5 }),
    ).toBeNull();
  });
});
