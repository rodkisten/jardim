import { describe, expect, it } from "vitest";
import { editTableColumns } from "./table-columns";

describe("editTableColumns", () => {
  it("adds a cell to every row without mutating input", () => {
    const columns = ["A"];
    const rows = [["1"], ["2"]];
    expect(editTableColumns(columns, rows, { type: "add" })).toEqual({
      columns: ["A", "Nova coluna"],
      rows: [
        ["1", ""],
        ["2", ""],
      ],
    });
    expect(rows).toEqual([["1"], ["2"]]);
  });

  it("removes the matching cell from every row", () => {
    expect(
      editTableColumns(["A", "B"], [["1", "2"]], { type: "remove", index: 0 }),
    ).toEqual({
      columns: ["B"],
      rows: [["2"]],
    });
  });

  it("enforces column bounds", () => {
    expect(
      editTableColumns(["A"], [], { type: "remove", index: 0 }),
    ).toBeNull();
    expect(
      editTableColumns(Array(12).fill("A"), [], { type: "add" }),
    ).toBeNull();
    expect(
      editTableColumns(["A", "B"], [], { type: "remove", index: 2 }),
    ).toBeNull();
  });
});
