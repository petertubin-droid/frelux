import { describe, expect, it } from "vitest";
import { newRowId, withRowIds } from "../row-ids";

describe("row ids", () => {
  it("never repeats an id", () => {
    const ids = new Set(Array.from({ length: 500 }, () => newRowId()));
    expect(ids.size).toBe(500);
  });
  it("keeps existing ids and fills missing ones", () => {
    const rows = withRowIds([{ id: "a", n: 1 }, { n: 2 }, { n: 3 }]);
    expect(rows[0].id).toBe("a");
    expect(rows[1].id).toBeTruthy();
    expect(rows[2].id).toBeTruthy();
    expect(rows[1].id).not.toBe(rows[2].id);
    expect(rows.map((r) => r.n)).toEqual([1, 2, 3]);
  });
});
