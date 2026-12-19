// Behavioural tests for the Visual Finishing Estimator: a visitor uploads a
// room photo, the vision service proposes candidate surfaces, the visitor
// types the real sizes, and the deterministic engine prices the paint. The
// photo never sets a size: every square metre comes from the visitor.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { VisualSurface } from "@/lib/plan-vision/visual-finishing-types";
import type { MarketFinishingRates } from "@/lib/plan-vision/visual-finishing-types";

const requestAi = vi.fn();
const resolveRates = vi.fn();

vi.mock("@/lib/plan-vision/ai-visual-finishing", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/lib/plan-vision/ai-visual-finishing")
    >();
  return {
    ...actual,
    requestAiVisualFinishing: (...a: unknown[]) => requestAi(...a),
  };
});
vi.mock("@/lib/plan-vision/visual-finishing-engine", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/lib/plan-vision/visual-finishing-engine")
    >();
  return {
    ...actual,
    resolveMarketFinishingRates: (...a: unknown[]) => resolveRates(...a),
  };
});
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: () => {},
  useBreadcrumbJsonLd: () => {},
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import { VisualFinishingEstimator } from "@/components/estimation/VisualFinishingEstimator";

function surface(
  id: string,
  category: VisualSurface["category"],
  name: string,
): VisualSurface {
  return {
    id,
    category,
    name,
    confidence: 0.8,
    bbox: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
    measurementStatus: "incomplete",
    calibrationMethod: "uncalibrated",
    widthM: null,
    heightM: null,
    grossAreaM2: null,
    openings: [],
    deductedOpeningAreaM2: 0,
    netAreaM2: null,
    surfaceCondition: "smooth_new",
    isPartiallyObscured: false,
    notes: [],
  } as unknown as VisualSurface;
}

function rates(paint: number | null): MarketFinishingRates {
  return {
    marketCode: "NG",
    currency: "NGN",
    currencySymbol: "₦",
    paintBucketPrice: paint,
    puttyBucketPrice: null,
    tileBoxPrice: null,
    popBagPrice: null,
    flooringPackPrice: null,
    source: paint ? "verified_db" : "unverified",
    provenanceNote: "test",
  } as MarketFinishingRates;
}

async function uploadPhoto(
  file = new File([new Uint8Array([1, 2, 3])], "lounge.jpg", {
    type: "image/jpeg",
  }),
) {
  fireEvent.change(screen.getByLabelText("Photo upload"), {
    target: { files: [file] },
  });
}

function measure(id: string, width: string, height: string) {
  fireEvent.change(document.getElementById(`surface-width-${id}`)!, {
    target: { value: width },
  });
  fireEvent.change(document.getElementById(`surface-height-${id}`)!, {
    target: { value: height },
  });
}

const open = () =>
  render(
    <MemoryRouter>
      <VisualFinishingEstimator />
    </MemoryRouter>,
  );

/** The take-off table, read row by row as "name | qty | packs | unit | total | status". */
function rows(): string[] {
  const table = screen
    .getAllByRole("table")
    .find((t) => /Price Status/.test(t.textContent ?? ""))!;
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((r) =>
      within(r)
        .getAllByRole("cell")
        .map((c) => c.textContent!.trim())
        .join(" | "),
    );
}

const subtotal = () =>
  screen.getAllByText("Subtotal Material Cost").slice(-1)[0].parentElement!
    .textContent!;

function detected(...surfaces: VisualSurface[]) {
  requestAi.mockResolvedValue({
    detected_surfaces: surfaces,
    scene_notes: [],
    warnings: [],
    provider: "gemini-live",
    processed_at: "2026-12-19T00:00:00.000Z",
  });
}

describe("Visual Finishing Estimator behaviour", () => {
  beforeEach(() => {
    requestAi.mockReset();
    resolveRates.mockReset();
    resolveRates.mockResolvedValue(rates(30000));
    detected(
      surface("w1", "wall", "Back wall"),
      surface("c1", "ceiling", "Ceiling"),
    );
  });

  it("paints a measured wall and ceiling and never invents a primer price", async () => {
    open();
    await uploadPhoto();
    await screen.findByText(/Candidate label \(wall\)/);
    expect(requestAi).toHaveBeenCalledTimes(1);
    measure("w1", "4", "2.7");
    measure("c1", "4", "3");
    fireEvent.click(
      screen.getByRole("button", { name: /confirm entered dimensions/i }),
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: /calculate material takeoff/i,
      }),
    );
    // Wall 4 × 2.7 = 10.8 m² × 2 coats ÷ 10 m²/L = 2.16 L → 1 × 20 L at ₦30,000.
    // Ceiling 4 × 3 = 12 m² × 2 ÷ 10 = 2.4 L → 1 × 20 L at ₦30,000.
    // Primer 10.8 ÷ 12 m²/L = 0.9 L → 1 × 20 L, but nobody has priced primer.
    const r = rows();
    expect(r[0]).toBe(
      "Wall Emulsion Paint (2 coats) | 2.16 litres | 1 × 20L buckets | ₦30,000 | ₦30,000 | verified",
    );
    expect(r[1]).toMatch(
      /^Ceiling Paint .* \| 2\.4 litres \| 1 × 20L buckets \| ₦30,000 \| ₦30,000/,
    );
    expect(r[2]).toMatch(
      /^Alkali Resistant Primer \| 0\.9 litres \| 1 × 20L buckets \| — \| Price not configured \| price_unavailable/,
    );
    expect(r[2]).toMatch(/Enter your supplier's price per 20 L bucket/);
    // The old page priced primer at 80% of the paint (₦24,000, "verified").
    expect(document.body.textContent).not.toMatch(/24,000/);
    expect(
      screen.getByText("Quantities Verified / Prices Unconfigured"),
    ).toBeTruthy();
    expect(subtotal()).toMatch(/Requires local unit prices/);
  });

  it("prices the primer from the visitor's own figure", async () => {
    open();
    await uploadPhoto();
    await screen.findByText(/Candidate label \(wall\)/);
    measure("w1", "4", "2.7");
    measure("c1", "4", "3");
    fireEvent.click(
      screen.getByRole("button", { name: /confirm entered dimensions/i }),
    );
    fireEvent.change(
      await screen.findByLabelText(/^Primer price per 20 L bucket \(NGN\)/),
      { target: { value: "18000" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /calculate material takeoff/i }),
    );
    expect(rows()[2]).toMatch(/\| ₦18,000 \| ₦18,000 \| user_provided/);
    // 30,000 + 30,000 + 18,000 = 78,000.
    expect(screen.getByText("Fully Priced")).toBeTruthy();
    expect(subtotal()).toMatch(/₦78,000/);
  });

  it("buys a second bucket only past 20 L and drops lines the visitor unticks", async () => {
    detected(
      surface("w1", "wall", "Long wall"),
      surface("w2", "wall", "Opposite wall"),
      surface("c1", "ceiling", "Ceiling"),
    );
    open();
    await uploadPhoto();
    await screen
      .findByText(/Candidate label \(wall\)/, undefined)
      .catch(() => undefined);
    measure("w1", "12", "3");
    measure("w2", "12", "3");
    measure("c1", "12", "4");
    fireEvent.click(
      screen.getByRole("button", { name: /confirm entered dimensions/i }),
    );
    fireEvent.change(await screen.findByLabelText("Coats of Paint"), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByLabelText("Include Ceiling Painting"));
    fireEvent.click(screen.getByLabelText("Include Undercoat / Primer"));
    expect(screen.queryByLabelText(/^Primer price per 20 L bucket/)).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: /calculate material takeoff/i }),
    );
    // 2 × 12 × 3 = 72 m² × 3 coats ÷ 10 = 21.6 L → 2 × 20 L = ₦60,000.
    const r = rows();
    expect(r).toHaveLength(1);
    expect(r[0]).toBe(
      "Wall Emulsion Paint (3 coats) | 21.6 litres | 2 × 20L buckets | ₦30,000 | ₦60,000 | verified",
    );
    expect(subtotal()).toMatch(/₦60,000/);
  });

  it("uses the visitor's paint price where the market has none", async () => {
    resolveRates.mockResolvedValue(rates(null));
    detected(surface("w1", "wall", "Back wall"));
    open();
    await uploadPhoto();
    await screen.findByText(/Candidate label \(wall\)/);
    measure("w1", "5", "3");
    fireEvent.click(
      screen.getByRole("button", { name: /confirm entered dimensions/i }),
    );
    fireEvent.click(await screen.findByLabelText("Include Undercoat / Primer"));
    fireEvent.click(
      screen.getByRole("button", { name: /calculate material takeoff/i }),
    );
    // No market price: 15 m² × 2 ÷ 10 = 3 L, 1 bucket, unpriced with the reason.
    expect(rows()[0]).toMatch(
      /3 litres \| 1 × 20L buckets \| — \| Price not configured \| price_unavailable/,
    );
    expect(rows()[0]).toMatch(/Enter your local supplier price/);
    expect(subtotal()).toMatch(/Requires local unit prices/);
    // Back to the specification step with the visitor's own ₦35,000.
    fireEvent.click(screen.getByRole("button", { name: /3\s*Specification/ }));
    fireEvent.change(
      screen.getByLabelText(/^Manual Unit Price Override \(NGN\)/),
      {
        target: { value: "35000" },
      },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /calculate material takeoff/i }),
    );
    expect(rows()[0]).toMatch(/\| ₦35,000 \| ₦35,000 \| user_provided/);
    expect(subtotal()).toMatch(/₦35,000/);
  });

  it("will not take off a surface the visitor has not measured", async () => {
    open();
    await uploadPhoto();
    await screen.findByText(/Candidate label \(wall\)/);
    measure("w1", "4", "2.7");
    measure("c1", "4", "");
    fireEvent.click(
      screen.getByRole("button", { name: /confirm entered dimensions/i }),
    );
    expect(
      screen.getByText(
        "Enter positive width and height for every candidate surface (1 missing).",
      ),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /calculate material takeoff/i }),
    ).toBeNull();
    measure("c1", "-4", "3");
    fireEvent.click(
      screen.getByRole("button", { name: /confirm entered dimensions/i }),
    );
    expect(screen.getByText(/\(1 missing\)/)).toBeTruthy();
  });

  it("infers nothing when the vision service fails", async () => {
    requestAi.mockRejectedValue(new Error("down"));
    open();
    await uploadPhoto();
    expect(
      await screen.findByText(
        /Gemini analysis failed\. No surfaces were inferred/,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Candidate label/)).toBeNull();
  });

  it("refuses a PDF without sending it anywhere, and Start over clears the estimate", async () => {
    open();
    await uploadPhoto(
      new File(["%PDF"], "plan.pdf", { type: "application/pdf" }),
    );
    expect(
      screen.getByText(/File format "application\/pdf" is not supported/),
    ).toBeTruthy();
    expect(requestAi).not.toHaveBeenCalled();

    await uploadPhoto();
    await screen.findByText(/Candidate label \(wall\)/);
    measure("w1", "4", "2.7");
    measure("c1", "4", "3");
    fireEvent.click(
      screen.getByRole("button", { name: /confirm entered dimensions/i }),
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: /calculate material takeoff/i,
      }),
    );
    expect(rows().length).toBe(3);
    fireEvent.click(screen.getByRole("button", { name: /^start over$/i }));
    expect(screen.getByText("Upload or Capture Project Photo")).toBeTruthy();
    expect(screen.queryByText(/Wall Emulsion Paint/)).toBeNull();
  });

  describe("every line is priced from its own figure", () => {
    async function measuredActivity(
      activityLabel: RegExp,
      kind: VisualSurface["category"],
      width: string,
      height: string,
    ) {
      detected(surface("s1", kind, "Surface"));
      open();
      fireEvent.click(screen.getByRole("button", { name: activityLabel }));
      await uploadPhoto();
      await screen.findByText(new RegExp(`Candidate label \\(${kind}\\)`));
      measure("s1", width, height);
      fireEvent.click(
        screen.getByRole("button", { name: /confirm entered dimensions/i }),
      );
      await screen.findByRole("button", {
        name: /calculate material takeoff/i,
      });
    }
    const price = (label: RegExp, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    const calculate = () =>
      fireEvent.click(
        screen.getByRole("button", { name: /calculate material takeoff/i }),
      );

    it("tiling counts real tiles and leaves the sundries unpriced until entered", async () => {
      resolveRates.mockResolvedValue({ ...rates(null), tileBoxPrice: 12000 });
      await measuredActivity(/Floor & Wall Tiling/, "floor", "4", "5");
      calculate();
      // 4 × 5 = 20 m² + 10% = 22 m² ÷ (0.6 × 0.6 = 0.36 m²) = 61.1 → 62 tiles
      // → ceil(62 ÷ 4) = 16 boxes × ₦12,000 = ₦192,000.
      // (The page used to pass the unit as "m", which the tile engine reads
      // as zero metres: 0 tiles, 0 boxes, "Fully Priced" at ₦0.)
      let r = rows();
      expect(r[0]).toBe(
        "Floor Tiles (600mm × 600mm) | 62 tiles | 16 × boxes | ₦12,000 | ₦192,000 | verified",
      );
      // Adhesive 22 ÷ 4 m²/bag = 5.5 → 6 bags; grout 22 ÷ 15 = 1.47 → 2 kg;
      // spacers 1 pack. None is priced from the tile box any more (they were
      // 60%, 15% and 10% of it, marked verified).
      expect(r[1]).toMatch(
        /^Standard Tile Adhesive \| 6 bags \| 6 × 20kg bags \| — \| Price not configured \| price_unavailable/,
      );
      expect(r[2]).toMatch(
        /^Tile Joint Grout \| 2 kg \| 2 × kg packs \| — \| Price not configured/,
      );
      expect(r[3]).toMatch(
        /^Tile Spacers \(3mm\) \| 1 packs \| 1 × 100-pc packs \| — \| Price not configured/,
      );
      expect(subtotal()).toMatch(/Requires local unit prices/);

      fireEvent.click(
        screen.getByRole("button", { name: /3\s*Specification/ }),
      );
      price(/^Tile adhesive price per 20 kg bag \(NGN\)/, "9000");
      price(/^Grout price per kg \(NGN\)/, "1500");
      price(/^Spacer price per 100-piece pack \(NGN\)/, "1000");
      calculate();
      r = rows();
      expect(r[1]).toMatch(/\| ₦9,000 \| ₦54,000 \| user_provided/);
      // 192,000 + 54,000 + 3,000 + 1,000 = 250,000.
      expect(screen.getByText("Fully Priced")).toBeTruthy();
      expect(subtotal()).toMatch(/₦250,000/);
    });

    it("vinyl is priced per m² from the visitor, never from a laminate pack price", async () => {
      resolveRates.mockResolvedValue({
        ...rates(null),
        flooringPackPrice: 15000,
      });
      await measuredActivity(/Plank & Sheet Flooring/, "floor", "4", "5");
      fireEvent.change(screen.getByLabelText("Flooring Product"), {
        target: { value: "vinyl" },
      });
      expect(screen.getByText(/Price per m² of vinyl\./)).toBeTruthy();
      calculate();
      // 20 m² + 10% = 22 m² of vinyl. The page used to price it at half the
      // ₦15,000 laminate pack (₦7,500 per m², "verified").
      expect(rows()[0]).toMatch(
        /^Vinyl \/ PVC flooring \| 22 m² \| 22 × m² \| — \| Price not configured \| price_unavailable/,
      );
      expect(rows()[0]).toMatch(/none is derived from a laminate pack price/);
      expect(document.body.textContent).not.toMatch(/7,500/);

      fireEvent.click(
        screen.getByRole("button", { name: /3\s*Specification/ }),
      );
      price(/^Manual Unit Price Override \(NGN\)/, "6000");
      price(/^Underlay price per roll \(NGN\)/, "20000");
      price(/^Skirting price per metre \(NGN\)/, "1200");
      calculate();
      // 22 × 6,000 = 132,000; underlay 22 ÷ 15 → 2 rolls = 40,000;
      // skirting √20 × 4 = 17.9 → 18 m × 1,200 = 21,600. Total 193,600.
      expect(rows()[0]).toMatch(/\| ₦6,000 \| ₦132,000 \| user_provided/);
      expect(subtotal()).toMatch(/₦193,600/);
    });

    it("laminate takes the market pack price and the visitor's extras", async () => {
      resolveRates.mockResolvedValue({
        ...rates(null),
        flooringPackPrice: 15000,
      });
      await measuredActivity(/Plank & Sheet Flooring/, "floor", "4", "5");
      expect(
        (
          screen.getByLabelText(
            /^Manual Unit Price Override/,
          ) as HTMLInputElement
        ).placeholder,
      ).toBe("Default: 15000");
      price(/^Underlay price per roll \(NGN\)/, "20000");
      price(/^Skirting price per metre \(NGN\)/, "1200");
      calculate();
      // 22 m² ÷ 2.13 m²/pack = 10.3 → 11 packs × 15,000 = 165,000
      // + 40,000 underlay + 21,600 skirting = 226,600.
      expect(rows()[0]).toMatch(
        /11 packs .*\| ₦15,000 \| ₦165,000 \| verified/,
      );
      expect(subtotal()).toMatch(/₦226,600/);
    });

    it("POP cement and fibre carry their own prices", async () => {
      await measuredActivity(/POP \/ Ceiling Finishing/, "ceiling", "4", "5");
      price(/^Manual Unit Price Override \(NGN\)/, "5000");
      calculate();
      // 20 m² × 1.1 ÷ 4 m²/bag = 5.5 → 6 bags × 5,000 = 30,000; cement
      // ceil(6 × 0.5) = 3 bags and fibre ceil(6 × 0.25) = 2 packs, unpriced.
      // (They used to be 80% and 40% of the POP bag: ₦4,000 and ₦2,000.)
      let r = rows();
      expect(r[0]).toMatch(
        /^Plaster of Paris \(POP\) \| 6 bags .*\| ₦5,000 \| ₦30,000 \| user_provided/,
      );
      expect(r[1]).toMatch(
        /^Portland Cement \(Binder\) \| 3 bags .*\| — \| Price not configured/,
      );
      expect(r[2]).toMatch(
        /^Reinforcing Fibre \| 2 packs .*\| — \| Price not configured/,
      );
      fireEvent.click(
        screen.getByRole("button", { name: /3\s*Specification/ }),
      );
      price(/^Cement price per 50 kg bag \(NGN\)/, "13000");
      price(/^Reinforcing fibre price per pack \(NGN\)/, "2000");
      calculate();
      r = rows();
      // 30,000 + 3 × 13,000 + 2 × 2,000 = 73,000.
      expect(r[1]).toMatch(/\| ₦13,000 \| ₦39,000 \| user_provided/);
      expect(subtotal()).toMatch(/₦73,000/);
    });

    it("white cement in the screeding mix is not 70% of the putty price", async () => {
      await measuredActivity(/Wall Screeding/, "wall", "5", "3");
      expect(screen.queryByLabelText(/^White cement price/)).toBeNull();
      fireEvent.change(screen.getByLabelText("Screeding System"), {
        target: { value: "white_cement_paint" },
      });
      price(/^Manual Unit Price Override \(NGN\)/, "25000");
      calculate();
      // 15 m² wall: 2 buckets of screeding paint × 25,000 = 50,000;
      // 1 × 40 kg bag of white cement, unpriced (it used to be ₦17,500).
      expect(rows()[0]).toMatch(
        /^Screeding Base Paint \| 2 buckets .*\| ₦50,000/,
      );
      expect(rows()[1]).toMatch(
        /^White Cement \(40kg\) \| 1 bags .*\| — \| Price not configured/,
      );
      expect(document.body.textContent).not.toMatch(/17,500/);
      fireEvent.click(
        screen.getByRole("button", { name: /3\s*Specification/ }),
      );
      price(/^White cement price per 40 kg bag \(NGN\)/, "14000");
      calculate();
      expect(subtotal()).toMatch(/₦64,000/);
    });
  });
});
