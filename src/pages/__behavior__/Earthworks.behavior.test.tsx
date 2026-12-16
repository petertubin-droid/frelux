/**
 * Behavioural tests for the earthworks cut & fill page: a visitor enters
 * surveyed cross-sections and their own soil factors, presses Calculate, and
 * reads the volumes back.
 *
 * Average end area, worked by hand. Stations 0 / 10 / 30 m with cut 2, 4, 0 m²
 * and fill 1, 3, 1 m²: cut = 3 × 10 + 2 × 20 = 70 m³; fill = 2 × 10 + 2 × 20
 * = 60 m³. Bulking 25 % → 87.5 m³ loose; shrinkage 20 % → 60 / 0.8 = 75 m³
 * bank-equivalent fill.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadCsv } from "@/lib/export-utils";
import { publishEntitlement, resetEntitlement } from "@/lib/entitlement-store";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import EarthworksEstimator from "@/pages/EarthworksEstimator";

vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
}));
vi.mock("@/lib/export-utils", () => ({ downloadCsv: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false, isPaid: false })),
}));

const renderPage = ({ metric = true } = {}) => {
  render(
    <MemoryRouter>
      <EarthworksEstimator />
    </MemoryRouter>,
  );
  if (metric) {
    fireEvent.click(screen.getByRole("button", { name: "Metres" }));
    fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
  }
};

const set = (name: string, value: string) =>
  fireEvent.change(screen.getByRole("spinbutton", { name }), {
    target: { value },
  });

type Station = [chainage: string, cut: string, fill: string];
const enterStations = (stations: Station[], len = "m", area = "m²") => {
  stations.forEach(([chainage, cut, fill], i) => {
    if (i >= 2)
      fireEvent.click(screen.getByRole("button", { name: "+ Add station" }));
    set(`Station ${i + 1} Chainage (${len})`, chainage);
    set(`Station ${i + 1} Cut area (${area})`, cut);
    set(`Station ${i + 1} Fill area (${area})`, fill);
  });
};
const setFactors = (bulking: string, shrinkage: string) => {
  const [b, s] = screen.getAllByPlaceholderText("Enter verified factor");
  fireEvent.change(b, { target: { value: bulking } });
  fireEvent.change(s, { target: { value: shrinkage } });
};
const calculate = () =>
  fireEvent.click(
    screen.getByRole("button", { name: /Calculate cut & fill/i }),
  );
const volume = (label: string) =>
  screen.getByText(label, { exact: true }).nextElementSibling?.textContent;

const THREE_STATIONS: Station[] = [
  ["0", "2", "1"],
  ["10", "4", "3"],
  ["30", "0", "1"],
];

describe("Earthworks cut & fill: what a visitor sees", () => {
  it("sums average-end-area volumes and applies the visitor's factors", () => {
    renderPage();
    enterStations(THREE_STATIONS);
    setFactors("25", "20");
    calculate();
    expect(volume("Bank cut")).toBe("70 m³");
    expect(volume("Compacted fill")).toBe("60 m³");
    expect(volume("Loose haul")).toBe("87.5 m³");
    expect(volume("Bank-equivalent fill")).toBe("75 m³");
    // No reuse confirmation, so no import or surplus is claimed.
    expect(screen.queryByText(/bank-volume import required/)).toBeNull();
    expect(screen.queryByText(/potential bank-volume surplus/)).toBeNull();
  });

  it("shows the import shortfall only once the engineer confirms reuse", () => {
    renderPage();
    enterStations(THREE_STATIONS);
    setFactors("25", "20");
    fireEvent.click(screen.getByRole("checkbox"));
    calculate();
    // 70 m³ of cut against 75 m³ bank-equivalent fill: 5 m³ to bring in.
    expect(screen.getByText(/bank-volume import required/).textContent).toMatch(
      /^5 m³/,
    );
  });

  it("shows a surplus when the cut covers the fill", () => {
    renderPage();
    enterStations(THREE_STATIONS);
    setFactors("0", "0");
    fireEvent.click(screen.getByRole("checkbox"));
    calculate();
    // 70 m³ cut, 60 m³ fill: 10 m³ left over. Zero factors are accepted.
    expect(volume("Loose haul")).toBe("70 m³");
    expect(screen.getByText(/bank-volume surplus/).textContent).toMatch(
      /^10 m³/,
    );
  });

  it("converts feet and square feet, and shows cubic yards too", () => {
    renderPage({ metric: false });
    // 30 sq ft average × 100 ft = 3000 ft³ = 84.95 m³ = 111.11 yd³.
    enterStations(
      [
        ["0", "20", "0"],
        ["100", "40", "0"],
      ],
      "ft",
      "sq ft",
    );
    setFactors("0", "0");
    calculate();
    expect(volume("Bank cut")).toBe("84.95 m³ (111.11 yd³)");
  });

  it("refuses blanks rather than treating them as zero", () => {
    renderPage();
    enterStations(THREE_STATIONS.slice(0, 2));
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Enter every station chainage/,
    );
    expect(screen.queryByText("Bank cut")).toBeNull();
  });

  it("refuses chainages that do not increase", () => {
    renderPage();
    enterStations([
      ["10", "2", "1"],
      ["10", "4", "3"],
    ]);
    setFactors("25", "20");
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /strictly increasing with no duplicates/,
    );
    expect(screen.queryByText("Bank cut")).toBeNull();
  });

  it("refuses a 100 % shrinkage, which would divide by zero", () => {
    renderPage();
    enterStations(THREE_STATIONS.slice(0, 2));
    setFactors("25", "100");
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Shrinkage percentage must be at least 0% and less than 100%/,
    );
  });

  it("refuses a negative cut area", () => {
    renderPage();
    enterStations([
      ["0", "-2", "1"],
      ["10", "4", "3"],
    ]);
    setFactors("25", "20");
    calculate();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Station 1: cut area must be zero or greater/,
    );
  });

  it("drops a removed station from the takeoff", () => {
    renderPage();
    enterStations(THREE_STATIONS);
    setFactors("0", "0");
    expect(
      screen.getByRole("button", { name: "Remove station 1" }),
    ).not.toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Remove station 3" }));
    calculate();
    // Only the first interval remains: 30 m³ cut, 20 m³ fill.
    expect(volume("Bank cut")).toBe("30 m³");
    expect(volume("Compacted fill")).toBe("20 m³");
    // Two stations is the minimum for a section.
    expect(
      screen.getByRole("button", { name: "Remove station 1" }),
    ).toBeDisabled();
  });

  it("states the units the visitor actually chose", () => {
    renderPage({ metric: false });
    // The page opens in feet, so it must not say metres.
    expect(
      screen.queryByText("Chainage in metres; section areas in square metres."),
    ).toBeNull();
    expect(
      screen.getByText("Chainage in ft; section areas in sq ft."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Metres" }));
    fireEvent.click(screen.getByRole("button", { name: "Square metres" }));
    expect(
      screen.getByText("Chainage in m; section areas in m²."),
    ).toBeInTheDocument();
  });
});

describe("Earthworks cut & fill: a free visitor", () => {
  afterEach(() => {
    resetEntitlement();
    vi.mocked(downloadCsv).mockClear();
  });

  it("sees the first volumes, the plan panel and no way to take the full answer away", () => {
    publishEntitlement({ isPaid: false, isAdmin: false });
    renderPage();
    enterStations(THREE_STATIONS);
    setFactors("25", "20");
    calculate();
    // The preview rows are the same numbers a paying visitor gets.
    expect(volume("Bank cut")).toBe("70 m³");
    expect(volume("Compacted fill")).toBe("60 m³");
    expect(
      screen.queryByText("Bank-equivalent fill", { exact: true }),
    ).toBeNull();
    expect(screen.getAllByText("What stays free").length).toBeGreaterThan(0);
    const csv = screen.getByRole("button", { name: "Export CSV" });
    expect(csv).toBeDisabled();
    fireEvent.click(csv);
    expect(downloadCsv).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /Export PDF/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /WhatsApp/ })).toBeNull();
  });

  it("gets every row and the exports once the plan is known", () => {
    publishEntitlement({ isPaid: true, isAdmin: false });
    renderPage();
    enterStations(THREE_STATIONS);
    setFactors("25", "20");
    calculate();
    expect(volume("Bank-equivalent fill")).toBe("75 m³");
    expect(screen.queryByText("What stays free")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(downloadCsv).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("button", { name: /Export PDF/ }),
    ).toBeInTheDocument();
  });
});
