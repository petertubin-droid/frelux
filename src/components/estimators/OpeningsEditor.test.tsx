import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import OpeningsEditor, { type OpeningRow } from "./OpeningsEditor";
import {
  rowsDeductionM2,
  rowsToOpeningGroups,
} from "./OpeningsEditor";
import { tradeDeduction } from "@/lib/estimation/openings";

const rows: OpeningRow[] = [
  { id: "a", label: "Front Window", widthM: 1.2, heightM: 1.2, count: 2 },
];

function setup(overrides: Partial<Parameters<typeof OpeningsEditor>[0]> = {}) {
  const onChange = vi.fn();
  render(<OpeningsEditor openings={rows} onChange={onChange} {...overrides} />);
  return { onChange };
}

describe("OpeningsEditor", () => {
  it("renders a row with its label, size and quantity", () => {
    setup();
    expect(screen.getByDisplayValue("Front Window")).toBeInTheDocument();
    // width and height both read 1.2, so scope the assertion by label
    expect(screen.getByLabelText("Opening width")).toHaveValue(1.2);
    expect(screen.getByLabelText("Opening height")).toHaveValue(1.2);
    expect(screen.getByLabelText("Opening count")).toHaveValue(2);
  });

  it("adds a row through the add button", () => {
    const { onChange } = setup();
    fireEvent.click(screen.getByRole("button", { name: /add opening/i }));
    expect(onChange).toHaveBeenCalledTimes(1);
    const next = onChange.mock.calls[0][0] as OpeningRow[];
    expect(next).toHaveLength(2);
    expect(next[1].label).toBe("Opening 2");
  });

  it("converts imperial input back to metres", () => {
    const { onChange } = setup({ unitSystem: "imperial" });
    const width = screen.getByLabelText("Opening width");
    fireEvent.change(width, { target: { value: "4" } });
    const next = onChange.mock.calls[0][0] as OpeningRow[];
    expect(next[0].widthM).toBeCloseTo(1.2192, 4);
  });

  it("supports centimetre input while keeping opening geometry in metres", () => {
    const { onChange } = setup({ unitSystem: "centimeters" });
    const width = screen.getByLabelText("Opening width");
    expect(width).toHaveValue(120);
    fireEvent.change(width, { target: { value: "150" } });
    const next = onChange.mock.calls[0][0] as OpeningRow[];
    expect(next[0].widthM).toBeCloseTo(1.5, 6);
  });

  it("removes a row", () => {
    const { onChange } = setup();
    fireEvent.click(
      screen.getByRole("button", { name: /remove front window/i }),
    );
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("shows the empty hint when there are no openings", () => {
    setup({ openings: [] });
    expect(
      screen.getByText(
        /no openings added\. wall is calculated as solid perimeter/i,
      ),
    ).toBeInTheDocument();
  });

  it("flags rows that cannot be deducted instead of guessing", () => {
    setup({
      openings: [{ id: "z", label: "Zero", widthM: 0, heightM: 1, count: 1 }],
    });
    expect(
      screen.getByText(/need a width, height and quantity above zero/i),
    ).toBeInTheDocument();
  });

  it("hides the add button when the host engine cannot accept new kinds", () => {
    setup({ mode: "locked", allowAdd: false });
    expect(
      screen.queryByRole("button", { name: /add opening/i }),
    ).not.toBeInTheDocument();
  });

  it("locks the size cells in count mode and keeps the quantity editable", () => {
    const { onChange } = setup({ mode: "locked" });
    expect(screen.getByText(/1\.2 x 1\.2 m fixed/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Opening width")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Opening count"), {
      target: { value: "3" },
    });
    const next = onChange.mock.calls[0][0] as OpeningRow[];
    expect(next[0].count).toBe(3);
    expect(next[0].widthM).toBe(1.2);
  });
});

describe("shared opening policy", () => {
  const door = {
    id: "d1",
    label: "Door",
    widthM: 0.9,
    heightM: 2.1,
    count: 1,
    category: "internal_door" as const,
  };

  it("converts rows to the shared group shape in millimetres", () => {
    const groups = rowsToOpeningGroups([door]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      category: "internal_door",
      widthMm: 900,
      heightMm: 2100,
      count: 1,
    });
  });

  it("deducts a door with the same policy the engines use", () => {
    // 0.9 x 2.1 = 1.89 m2: the finishing policy deducts 85%, structural all.
    expect(rowsDeductionM2([door], "trade")).toBeCloseTo(1.607, 3);
    expect(rowsDeductionM2([door], "structural")).toBeCloseTo(1.89, 3);
    expect(rowsDeductionM2([door], "trade")).toBeCloseTo(
      tradeDeduction(rowsToOpeningGroups([door])).deductionM2,
      3,
    );
  });

  it("ignores rows with no size instead of deducting a zero opening", () => {
    expect(
      rowsDeductionM2([{ ...door, widthM: 0 }], "structural"),
    ).toBe(0);
  });

  it("shows the running deduction when the page declares its policy", () => {
    render(
      <OpeningsEditor
        openings={[door]}
        onChange={() => {}}
        deductionPolicy="trade"
      />,
    );
    expect(screen.getByText(/Openings deducted/i)).toBeInTheDocument();
    expect(screen.getByText(/1\.61 m²/)).toBeInTheDocument();
  });
});
