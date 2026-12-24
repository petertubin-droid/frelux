/**
 * Behavioural tests for the excavation page, against hand-worked figures:
 *   dug width  = W + 2 x working space
 *   dug length = L (trench run) or L + 2 x working space (isolated pit)
 *   bank       = dug length x dug width x D x count
 *   loose      = bank x (1 + bulking); backfill = bank x fraction
 *   cart away  = (bank - backfill) x (1 + bulking); loads = ceil(cart / truck)
 * Feet: 1 ft = 0.3048 m, 1 yd3 = 27 ft3 = 0.764554857984 m3.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Excavation from "@/pages/Excavation";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
// A marker, so the page's own ad placement can be seen (ADS-6).
vi.mock("@/components/ui/AdSlot", () => ({
  default: ({ slotKey }: { slotKey: string }) => (
    <div data-testid="ad-slot" data-slot={slotKey} />
  ),
}));

const where = vi.hoisted(() => ({ length: "meters" as "meters" | "feet" }));
vi.mock("@/lib/international/market-context", async (orig) => {
  const actual =
    await orig<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({
      ...actual.useMarket(),
      preferredLengthUnit: where.length,
    }),
  };
});
afterEach(() => {
  where.length = "meters";
});

function open() {
  render(
    <MemoryRouter>
      <Excavation />
    </MemoryRouter>,
  );
}
const field = (label: RegExp) => screen.getByLabelText(label);
const set = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const value = (label: string) => {
  const card = screen.getByText(label, { selector: "p" })
    .parentElement as HTMLElement;
  return within(card).getAllByText(/./)[1].textContent ?? "";
};

describe("Excavation, as an estimator uses it", () => {
  it("places one in-content ad after the tool, since the layout adds none here", () => {
    open();
    const slots = screen.getAllByTestId("ad-slot");
    expect(slots).toHaveLength(1);
    expect(slots[0]).toHaveAttribute("data-slot", "calculator_native");
    // after the results, not ahead of them
    const result = screen.getByText("Dug volume (bank)", { selector: "p" });
    expect(
      result.compareDocumentPosition(slots[0]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows the default 10 m trench worked by hand", () => {
    open();
    // 10 x (0.6 + 0.6) x 1.2 = 14.40; x 1.25 = 18.00; x 0.6 = 8.64;
    // (14.40 - 8.64) x 1.25 = 7.20 -> 1 load of 8; 14.40 x 1.30795 = 18.83 yd3
    expect(value("Dug volume (bank)")).toBe("14.40");
    expect(value("Bulked spoil")).toBe("18.00");
    expect(value("Backfill")).toBe("8.64");
    expect(value("Cart away")).toBe("7.20");
    expect(value("Tipper loads")).toBe("1");
    expect(value("In cubic yards")).toBe("18.83");
    expect(screen.getByText(/Dug width 1\.20 m/)).toBeInTheDocument();
  });

  it("an isolated pit takes working space on all four sides", () => {
    open();
    fireEvent.change(field(/^Dig/i), { target: { value: "pit" } });
    set(/^Length/i, "1.2");
    set(/^Width/i, "1.2");
    set(/^Depth/i, "1");
    set(/Number of runs or pits/i, "4");
    // 1.8 x 1.8 x 1.0 x 4 = 12.96 (a trench reading gave 1.2 x 1.8 x 4 = 8.64)
    expect(value("Dug volume (bank)")).toBe("12.96");
    expect(value("Bulked spoil")).toBe("16.20");
    expect(value("Backfill")).toBe("7.78"); // 7.776
    expect(value("Cart away")).toBe("6.48"); // 5.184 x 1.25
    expect(screen.getByText(/Dug 1\.80 x 1\.80 m per pit/)).toBeInTheDocument();
    // back to a trench run: only the width is widened
    fireEvent.change(field(/^Dig/i), { target: { value: "trench" } });
    expect(value("Dug volume (bank)")).toBe("8.64");
  });

  it("a cleared working-space box is named, not read as a bulk cut", () => {
    open();
    set(/Working space/i, "");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter the working space (0 for a bulk cut).",
    );
    expect(screen.queryByText("Dug volume (bank)")).not.toBeInTheDocument();
    set(/Working space/i, "0");
    // 10 x 0.6 x 1.2 = 7.20
    expect(value("Dug volume (bank)")).toBe("7.20");
  });

  it("a cleared backfill box is named; 0 carts all of the spoil away", () => {
    open();
    set(/Backfill as a fraction/i, "");
    expect(screen.getByRole("alert")).toHaveTextContent(/backfill fraction/);
    set(/Backfill as a fraction/i, "0");
    // 14.40 x 1.25 = 18.00 loose; 18 / 8 = 2.25 -> 3 loads
    expect(value("Cart away")).toBe("18.00");
    expect(value("Tipper loads")).toBe("3");
  });

  it("refuses part of a pit", () => {
    open();
    set(/Number of runs or pits/i, "2.5");
    expect(screen.getByRole("alert")).toHaveTextContent(/whole number/);
    set(/Number of runs or pits/i, "2");
    expect(value("Dug volume (bank)")).toBe("28.80");
  });

  it("a feet market digs in feet and carts by the cubic yard", () => {
    where.length = "feet";
    open();
    expect(field(/^Units/i)).toHaveValue("ft");
    expect(field(/Length \(ft\)/i)).toHaveValue(33);
    expect(field(/Truck capacity \(yd3\)/i)).toHaveValue(10);
    // 33 x (2 + 2) x 4 = 528 ft3 = 19.56 yd3; x 1.25 = 24.44; x 0.6 = 11.73;
    // 7.822 x 1.25 = 9.78 yd3 -> 1 load of 10; 528 ft3 = 14.95 m3
    expect(value("Dug volume (bank)")).toBe("19.56");
    expect(value("Bulked spoil")).toBe("24.44");
    expect(value("Backfill")).toBe("11.73");
    expect(value("Cart away")).toBe("9.78");
    expect(value("Tipper loads")).toBe("1");
    expect(value("In cubic metres")).toBe("14.95");
    expect(screen.getByText(/Dug width 4\.00 ft/)).toBeInTheDocument();
  });

  it("switching units converts the boxes, so the same hole is quoted", () => {
    open();
    fireEvent.change(field(/^Units/i), { target: { value: "ft" } });
    expect(field(/Length \(ft\)/i)).toHaveValue(32.808);
    expect(field(/Width \(ft\)/i)).toHaveValue(1.969);
    expect(field(/Truck capacity \(yd3\)/i)).toHaveValue(10.464);
    // the same 14.40 m3 trench, now 18.83 yd3
    expect(value("Dug volume (bank)")).toBe("18.83");
    expect(value("In cubic metres")).toBe("14.40");
    fireEvent.change(field(/^Units/i), { target: { value: "m" } });
    expect(field(/Length \(m\)/i)).toHaveValue(10);
    expect(field(/Truck capacity \(m3\)/i)).toHaveValue(8);
    expect(value("Dug volume (bank)")).toBe("14.40");
  });
});
