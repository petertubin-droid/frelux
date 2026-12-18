/**
 * Behavioural tests for the light-gauge steel framing takeoff. The visitor
 * strips the sample house down to one plain wall and checks the schedule
 * against figures worked by hand (GB, C100x50x10-1.2 studs, U102 track):
 *   6,000 mm at 600 centres → ceil(6000 / 600) + 1 = 11 studs
 *   stud cut = 2,700 − 2 × 1.2 mm track = 2,697 mm
 *   top and bottom track one 6,000 mm run each
 *   bridging every 1,200 mm on a 2,700 mm wall → 2 strap rows, both flanges = 4
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

const market = vi.hoisted(() => ({ code: "GB" }));

vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    marketCode: market.code,
    market: { currencySymbol: market.code === "US" ? "$" : "£" },
  }),
}));
vi.mock("@/lib/useTemplateLoader", () => ({
  useTemplateLoader: () => ({ templateData: null }),
}));
vi.mock("@/components/tools/ToolShell", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/templates/LoadTemplateButton", () => ({
  default: () => null,
}));
vi.mock("@/components/templates/SaveTemplateButton", () => ({
  default: () => null,
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

import SteelFramingCalculator from "@/pages/SteelFramingCalculator";

function renderPage() {
  return render(
    <MemoryRouter>
      <SteelFramingCalculator />
    </MemoryRouter>,
  );
}

const field = (id: string) => document.getElementById(id) as HTMLInputElement;
function typeInto(id: string, value: string) {
  const el = field(id);
  fireEvent.focus(el);
  fireEvent.change(el, { target: { value } });
  fireEvent.blur(el);
}

function member(label: string) {
  const table = screen.getByRole("region", { name: /Member schedule/i });
  const row = within(table).getByText(label).closest("tr")!;
  const cells = row.querySelectorAll("td");
  return { pieces: cells[1].textContent, cut: cells[2].textContent };
}

/** One 6 m × 2.7 m wall, no openings, no corners or junctions, walls only. */
function oneWall() {
  for (const name of ["Side wall", "Back wall", "Internal partition"])
    fireEvent.click(screen.getByRole("button", { name: `Remove ${name}` }));
  while (screen.queryAllByRole("button", { name: /^Remove opening/ }).length)
    fireEvent.click(
      screen.getAllByRole("button", { name: /^Remove opening/ })[0],
    );
  typeInto("sf-corners", "0");
  typeInto("sf-junctions", "0");
  typeInto("sf-w0-l", "6");
  for (const name of ["Include floor joists", "Include roof rafters"]) {
    const box = screen.getByRole("checkbox", { name }) as HTMLInputElement;
    if (box.checked) fireEvent.click(box);
  }
}

describe("Steel framing takeoff: what a visitor sees", () => {
  it("counts studs, track and bridging on one plain 6 m wall", () => {
    market.code = "GB";
    renderPage();
    oneWall();
    expect(member("Common studs, Front wall")).toEqual({
      pieces: "11",
      cut: "2,697 mm",
    });
    expect(member("Top track, Front wall")).toEqual({
      pieces: "1",
      cut: "6,000 mm",
    });
    expect(member("Bottom track, Front wall").pieces).toBe("1");
    expect(member("Flat strap bridging, Front wall").pieces).toBe("4");
  });

  it("adds studs when the centres close to 400 mm", () => {
    market.code = "GB";
    renderPage();
    oneWall();
    fireEvent.change(document.getElementById("sf-spacing")!, {
      target: { value: "400" },
    });
    // ceil(6000 / 400) + 1 = 16
    expect(member("Common studs, Front wall").pieces).toBe("16");
  });

  it("doubles every member when the visitor builds two identical walls", () => {
    market.code = "GB";
    renderPage();
    oneWall();
    fireEvent.change(screen.getByLabelText(/^Identical walls/), {
      target: { value: "2" },
    });
    expect(member("Common studs, Front wall").pieces).toBe("22");
    expect(member("Top track, Front wall").pieces).toBe("2");
  });

  it("shows the same cuts in inches when switched to imperial", () => {
    market.code = "GB";
    renderPage();
    oneWall();
    fireEvent.click(screen.getByRole("button", { name: "Imperial" }));
    // 2,697 mm ÷ 25.4 = 106.18 in; 6,000 mm = 236.22 in
    expect(member("Common studs, Front wall").cut).toBe("106.18 in");
    expect(member("Top track, Front wall").cut).toBe("236.22 in");
  });

  it("names the problem instead of a takeoff when the length is cleared", () => {
    market.code = "GB";
    renderPage();
    oneWall();
    const el = field("sf-w0-l");
    fireEvent.focus(el);
    fireEvent.change(el, { target: { value: "" } });
    expect(screen.getByRole("alert").textContent).toMatch(/\w/);
    expect(
      screen.queryByRole("region", { name: /Member schedule/i }),
    ).toBeNull();
    // No drawing of a wall with no length (it was an SVG of NaN sizes).
    expect(screen.queryByTestId("steel-framing-diagram")).toBeNull();
  });
});
