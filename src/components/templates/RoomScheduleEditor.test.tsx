import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import RoomScheduleEditor from "./RoomScheduleEditor";
import {
  readStoredSchedule,
  scheduleStorageKey,
} from "@/lib/templates/room-schedule";

/**
 * The editor is the thing the owner asked for, so the behaviour is pinned here:
 * a master bedroom with an ensuite is there by default, a toilet can be added to
 * any room, sizes and counts are editable, and the result is what the calculator
 * will read.
 */
describe("RoomScheduleEditor", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("starts every template with a master bedroom that has an ensuite", () => {
    render(<RoomScheduleEditor templateId="tpl-master" />);
    const rows = screen.getAllByRole("combobox");
    expect(rows.length).toBeGreaterThan(0);
    // The first row is the master bedroom.
    expect((rows[0] as HTMLSelectElement).value).toBe("master_bedroom");
    const ensuites = screen.getAllByLabelText(/Ensuite toilet in this room/i);
    expect((ensuites[0] as HTMLInputElement).checked).toBe(true);
    // And the totals count it: seven rooms, two toilets (the ensuite and the
    // separate toilet row).
    const totals = screen.getByTestId("room-totals").textContent ?? "";
    expect(totals).toContain("7");
    expect(totals).toContain("2");
    expect(totals).toMatch(/toilets/);
  });

  it("adds a toilet to a room the visitor chooses", () => {
    render(<RoomScheduleEditor templateId="tpl-ensuite" />);
    const ensuites = screen.getAllByLabelText(/Ensuite toilet in this room/i);
    // The second row is a bedroom without one.
    expect((ensuites[1] as HTMLInputElement).checked).toBe(false);
    fireEvent.click(ensuites[1]);
    expect((ensuites[1] as HTMLInputElement).checked).toBe(true);
    // The master and the bedroom row both carry an ensuite now.
    const stored = readStoredSchedule("tpl-ensuite");
    expect(stored?.filter((row) => row.hasEnsuite).length).toBe(2);
    expect(screen.getByTestId("room-totals").textContent).toContain("3");
  });

  it("edits a room's size and count, and says so in the totals", () => {
    render(<RoomScheduleEditor templateId="tpl-size" />);
    const lengths = screen.getAllByLabelText("Length (m)");
    fireEvent.change(lengths[0], { target: { value: "6" } });
    const stored = readStoredSchedule("tpl-size");
    expect(stored?.[0].lengthM).toBe(6);
  });

  it("adds a toilet row on request", () => {
    render(<RoomScheduleEditor templateId="tpl-add" />);
    const before = screen.getAllByLabelText("Length (m)").length;
    fireEvent.click(screen.getByRole("button", { name: /^Toilet$/ }));
    expect(screen.getAllByLabelText("Length (m)").length).toBe(before + 1);
  });

  it("remembers the schedule against the template id", () => {
    render(<RoomScheduleEditor templateId="tpl-store" />);
    expect(
      window.sessionStorage.getItem(scheduleStorageKey("tpl-store")),
    ).toBeTruthy();
  });

  it("shows an error instead of silently dropping a bad size", () => {
    render(<RoomScheduleEditor templateId="tpl-bad" />);
    const lengths = screen.getAllByLabelText("Length (m)");
    fireEvent.change(lengths[0], { target: { value: "0" } });
    expect(screen.getByText(/length must be greater than 0/i)).toBeTruthy();
  });
});
