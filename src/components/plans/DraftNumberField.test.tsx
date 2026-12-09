import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { DraftNumberField } from "@/components/plans/DraftNumberField";
import { settleDraftNumber } from "@/lib/plans/draft-number";

function Harness({
  onCommit,
  min = 1,
  max = 30,
  start = 3,
}: {
  onCommit: (v: number) => void;
  min?: number;
  max?: number;
  start?: number;
}) {
  const [value, setValue] = useState(start);
  return (
    <DraftNumberField
      aria-label="Width"
      value={value}
      min={min}
      max={max}
      onCommit={(v) => {
        onCommit(v);
        setValue(v);
      }}
    />
  );
}

describe("DraftNumberField", () => {
  it("settles a draft: in range as typed, clamped, or nothing", () => {
    expect(settleDraftNumber("4.5", 1, 30)).toBe(4.5);
    expect(settleDraftNumber("0.2", 1, 30)).toBe(1);
    expect(settleDraftNumber("99", 1, 30)).toBe(30);
    expect(settleDraftNumber("", 1, 30)).toBeNull();
    expect(settleDraftNumber("4,5", 1, 30)).toBe(4.5);
  });

  it("never stores 0 when the box is cleared", () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    const box = screen.getByLabelText("Width") as HTMLInputElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "" } });
    expect(box.value).toBe("");
    fireEvent.blur(box);
    expect(onCommit).not.toHaveBeenCalled();
    expect(box.value).toBe("3");
  });

  it("lets a multi-digit value be typed without clamping the first digit", () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} min={1.5} />);
    const box = screen.getByLabelText("Width") as HTMLInputElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "1" } });
    expect(box.value).toBe("1");
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.change(box, { target: { value: "12" } });
    expect(onCommit).toHaveBeenLastCalledWith(12);
    fireEvent.blur(box);
    expect(box.value).toBe("12");
  });

  it("clamps an out-of-range value on blur and undoes an edit on Escape", () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    const box = screen.getByLabelText("Width") as HTMLInputElement;
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "0.3" } });
    fireEvent.blur(box);
    expect(onCommit).toHaveBeenLastCalledWith(1);
    expect(box.value).toBe("1");
    box.focus();
    fireEvent.change(box, { target: { value: "5" } });
    expect(onCommit).toHaveBeenLastCalledWith(5);
    fireEvent.keyDown(box, { key: "Escape" });
    expect(onCommit).toHaveBeenLastCalledWith(1);
    expect(box.value).toBe("1");
  });
});
