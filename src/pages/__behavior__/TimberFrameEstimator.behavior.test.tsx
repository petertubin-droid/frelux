/**
 * Behavioural tests for the timber frame takeoff: a visitor types wall runs
 * (and openings), picks the section, centres, plates, nogging spacing,
 * sheathing and waste, and reads the takeoff and the priced lines.
 *
 * Hand-worked wall: 10 m x 2.4 m, 38 x 89 studs at 400 mm, 3 plates, noggings
 * at 1350 mm, 10% waste, one 0.9 x 2.1 m opening, OSB sheathing.
 *   studs ceil(10 / 0.4) + 1 = 26; stud length 26 x 2.4 x 1.1 = 68.64 m
 *   plates 10 x 3 x 1.1 = 33 m
 *   nogging rows ceil(2.4 / 1.35) - 1 = 1; 1 x 25 bays x 0.4 x 1.1 = 11 m
 *   lintel (0.9 + 0.3) x 1.1 = 1.32 m
 *   net face 24 - 1.89 = 22.11 m²; sheathing 22.11 x 1.1 = 24.32 m²
 *   sheets ceil(24.32 / (1.2192 x 2.4384)) = ceil(8.18) = 9
 *   fixings (26 x 12 + 11 x 6 + 9 x 40) x 0.0044 = 3.247 kg
 *   at ₦1,550/m: studs 106,392 + plates 51,150 + noggings 17,050
 *     + lintel 2,046 = ₦176,638; sheathing and fixings have no market rate.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: () => undefined,
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false, isPaid: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({
      market: { marketCode: "NG", currencyCode: "NGN", currencySymbol: "₦" },
    }),
  };
});
vi.mock("@/lib/pricing/price-book-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/pricing/price-book-context")>();
  return {
    ...actual,
    usePriceBook: () => ({
      resolve: () => ({ rates: { "timber-per-m": 1550 }, skipped: [] }),
    }),
  };
});

import TimberFrameEstimator from "@/pages/TimberFrameEstimator";

function renderPage() {
  render(
    <MemoryRouter>
      <TimberFrameEstimator />
    </MemoryRouter>,
  );
}

/** The first input or select whose label matches (wall 1, or a page setting). */
const field = (label: RegExp) =>
  screen.getAllByLabelText(label, {
    selector: "input, select",
  })[0] as HTMLInputElement;
const type = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });

const metric = () =>
  fireEvent.click(screen.getByRole("button", { name: "Metres" }));

/** The value printed under a takeoff label ("Studs", "Plates"…). */
function takeoff(label: string): string {
  const term = screen.getAllByText(label, { selector: "dt" })[0];
  return term.nextElementSibling?.textContent ?? "";
}

/** The amount on a priced line, by its role. */
function price(role: string): string {
  const prices = screen.getByRole("heading", { name: "Prices" }).parentElement!;
  const item = within(prices)
    .getAllByRole("listitem")
    .find((li) => li.textContent?.startsWith(role));
  if (!item) throw new Error(`no priced line ${role}`);
  return item.textContent ?? "";
}

function enterHandWorkedWall() {
  metric();
  type(/^Length/, "10");
  type(/^Height/, "2.4");
  type(/^Opening width/, "0.9");
  type(/^Opening height/, "2.1");
  type(/^Sheathing/, "osb");
}

describe("Timber frame takeoff: visitor frames a wall", () => {
  it("counts a 10 x 2.4 m wall with a door and OSB: 26 studs, 9 sheets, ₦176,638", () => {
    renderPage();
    enterHandWorkedWall();

    expect(takeoff("Studs")).toBe("26");
    expect(takeoff("Stud length")).toBe("68.64 m");
    expect(takeoff("Plates")).toBe("33 m");
    expect(takeoff("Noggings")).toBe("11 m");
    expect(takeoff("Lintels")).toBe("1");
    expect(takeoff("Net wall face")).toBe("22.11 m²");
    expect(takeoff("Sheathing")).toBe("24.32 m²");
    expect(takeoff("Sheets")).toBe("9");
    expect(takeoff("Fixings")).toBe("3.247 kg");

    expect(price("timber-stud")).toContain("₦106,392");
    expect(price("timber-lintel")).toContain("(1.32 m)");
    expect(price("timber-lintel")).toContain("₦2,046");
    expect(price("sheathing-board")).toContain("No market rate");
    const prices = screen.getByRole("heading", {
      name: "Prices",
    }).parentElement!;
    expect(within(prices).getByText("₦176,638")).toBeTruthy();
    expect(
      within(prices).getByText(
        /sheathing-board, frame-fixing could not be priced/,
      ),
    ).toBeTruthy();
  });

  it("reads a wall and its opening in feet: 40 x 8 ft less a 3 x 7 ft door is 299 sq ft", () => {
    renderPage();
    type(/^Length \(feet\)/i, "40");
    type(/^Height \(feet\)/i, "8");
    type(/^Opening width/, "3");
    type(/^Opening height/, "7");

    // 12.192 m at 400 mm: ceil(30.48) + 1 = 32 studs.
    expect(takeoff("Studs")).toBe("32");
    // 320 - 21 = 299 sq ft; 29.729 - 1.951 = 27.78 m².
    expect(takeoff("Net wall face")).toBe("299.0 sq ft (27.78 m²)");
    // Lintel (0.9144 + 0.3) x 1.1 = 1.34 m, shown as 4.4 ft.
    expect(price("timber-lintel")).toContain("4.4 ft (1.34 m)");
  });

  it("uses the openings list instead of the shortcut boxes, never both", () => {
    renderPage();
    enterHandWorkedWall();
    fireEvent.click(screen.getByRole("button", { name: /Add Opening/i }));

    // The list's default 1.2 x 1.2 m opening replaces the 0.9 x 2.1 m shortcut:
    // one lintel, and 24 - 1.44 = 22.56 m² of face.
    expect(takeoff("Lintels")).toBe("1");
    expect(takeoff("Net wall face")).toBe("22.56 m²");
  });

  it("follows the settings: 600 mm centres, 2 plates, no noggings, no waste", () => {
    renderPage();
    metric();
    type(/^Length/, "10");
    type(/^Height/, "2.4");
    type(/^Centres/, "600");
    type(/^Stud section/, "38x140");
    type(/^Plates per wall/, "2");
    type(/^Nogging spacing/, "0");
    type(/^Waste/, "0");

    // ceil(10 / 0.6) + 1 = 18 studs, 18 x 2.4 = 43.2 m; plates 2 x 10 = 20 m.
    expect(takeoff("Studs")).toBe("18");
    expect(takeoff("Stud length")).toBe("43.2 m");
    expect(takeoff("Plates")).toBe("20 m");
    expect(takeoff("Noggings")).toBe("0 m");
    expect(takeoff("Lintels")).toBe("0");
  });

  it("shows nothing for a wall with no height, and flags a tall wall and a wide opening", () => {
    renderPage();
    metric();
    type(/^Length/, "10");
    expect(screen.getByText(/Enter a wall length and height/i)).toBeTruthy();
    type(/^Height/, "0");
    expect(screen.getByText(/Enter a wall length and height/i)).toBeTruthy();

    type(/^Height/, "5");
    type(/^Opening width/, "3.5");
    type(/^Opening height/, "2.1");
    // 5000 / 89 = 56.2 against 50.
    expect(screen.getByText(/Height to depth ratio is 56\.2/)).toBeTruthy();
    expect(screen.getByText(/widest opening is 3\.5 m/)).toBeTruthy();
  });
});
