/**
 * Behaviour tests for the Building Decorator panel on its own: keyboard tabs
 * (including right-to-left), honest copy feedback when the clipboard is
 * missing, "Match wall" columns following the wall paint, and the colour
 * picker committing once per pause instead of once per drag step.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import BuildingDecoratorPanel, {
  CUSTOM_COLOR_COMMIT_MS,
} from "@/components/plans/BuildingDecoratorPanel";
import {
  applyPresetDecoration,
  type BuildingDecoration,
} from "@/lib/plans/building-decorator";

function Harness({
  initial = applyPresetDecoration("modern-minimal"),
  onChange,
}: {
  initial?: BuildingDecoration;
  onChange?: (next: BuildingDecoration) => void;
}) {
  const [decoration, setDecoration] = useState(initial);
  return (
    <BuildingDecoratorPanel
      decoration={decoration}
      onChange={(next) => {
        onChange?.(next);
        setDecoration(next);
      }}
      onReset={() => setDecoration(applyPresetDecoration(decoration.presetKey))}
    />
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.documentElement.dir = "";
});

describe("BuildingDecoratorPanel", () => {
  it("links every tab to its panel and moves with arrow, Home and End keys", () => {
    render(<Harness />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(7);
    expect(tabs.filter((tab) => tab.tabIndex === 0)).toHaveLength(1);

    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveAttribute("aria-labelledby", tabs[0].id);
    expect(tabs[0]).toHaveAttribute("aria-controls", panel.id);

    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Walls & base" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(document.activeElement).toBe(
      screen.getByRole("tab", { name: "Walls & base" }),
    );

    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(
      screen.getByRole("tab", { name: "Finish schedule" }),
    ).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: "Real styles" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expect(
      screen.getByRole("tab", { name: "Finish schedule" }),
    ).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(screen.getByRole("tab", { name: "Real styles" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("flips arrow keys in right-to-left languages", () => {
    document.documentElement.dir = "rtl";
    render(<Harness />);
    fireEvent.keyDown(screen.getByRole("tab", { name: "Real styles" }), {
      key: "ArrowLeft",
    });
    expect(screen.getByRole("tab", { name: "Walls & base" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("says the copy failed when the browser has no clipboard instead of claiming success", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    render(<Harness />);
    fireEvent.click(screen.getByRole("tab", { name: "Finish schedule" }));
    await act(async () => {
      fireEvent.click(screen.getByTestId("copy-finish-schedule"));
    });
    expect(screen.getByTestId("copy-finish-schedule")).toHaveTextContent(
      "Copy failed, try again",
    );
    expect(screen.getByRole("status")).toHaveTextContent(/could not copy/i);
    expect(screen.queryByText("Copied")).toBeNull();
  });

  it("announces a successful copy and shows the visual-only supplier note", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    render(<Harness />);
    fireEvent.click(screen.getByRole("tab", { name: "Finish schedule" }));
    expect(
      screen.getByText(/confirm product names, colour codes/i),
    ).toBeVisible();
    await act(async () => {
      fireEvent.click(screen.getByTestId("copy-finish-schedule"));
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Finish schedule copied",
    );
  });

  it("keeps Match wall columns in step with a new wall paint", () => {
    const seen: BuildingDecoration[] = [];
    render(<Harness onChange={(next) => seen.push(next)} />);
    fireEvent.click(screen.getByRole("tab", { name: "Walls & base" }));
    const columns = screen.getByRole("group", {
      name: "Porch columns & piers",
    });
    fireEvent.click(
      within(columns).getByRole("button", { name: "Match wall" }),
    );
    const paint = screen.getByRole("group", { name: "Exterior wall paint" });
    fireEvent.click(within(paint).getByRole("button", { name: /Sage olive/ }));
    const last = seen[seen.length - 1];
    expect(last.columnFinish).toBe("match-wall");
    expect(last.columnColor).toBe(last.wallColor);

    fireEvent.click(
      within(columns).getByRole("button", { name: "Dark steel" }),
    );
    fireEvent.click(within(paint).getByRole("button", { name: /Crisp white/ }));
    const after = seen[seen.length - 1];
    expect(after.columnFinish).toBe("matte-steel");
    expect(after.columnColor).not.toBe(after.wallColor);
  });

  it("commits a dragged custom colour once after the pause, and at once on blur", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole("tab", { name: "Roof & trim" }));
    const picker = screen.getByLabelText(
      "Roof color: Custom colour",
    ) as HTMLInputElement;
    for (const value of ["#110000", "#220000", "#330000", "#440000"]) {
      fireEvent.change(picker, { target: { value } });
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(picker.value).toBe("#440000");
    act(() => {
      vi.advanceTimersByTime(CUSTOM_COLOR_COMMIT_MS + 5);
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].roofColor).toBe(0x440000);

    fireEvent.change(picker, { target: { value: "#00ff00" } });
    fireEvent.blur(picker);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange.mock.calls[1][0].roofColor).toBe(0x00ff00);
    act(() => {
      vi.advanceTimersByTime(CUSTOM_COLOR_COMMIT_MS * 2);
    });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("keeps a pending custom colour when the user switches tab mid-drag", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole("tab", { name: "Roof & trim" }));
    fireEvent.change(
      screen.getByLabelText("Fascia board color: Custom colour"),
      {
        target: { value: "#abcdef" },
      },
    );
    fireEvent.click(screen.getByRole("tab", { name: "Site & lights" }));
    expect(onChange).toHaveBeenCalled();
    expect(
      onChange.mock.calls[onChange.mock.calls.length - 1][0].fasciaColor,
    ).toBe(0xabcdef);
  });
});
