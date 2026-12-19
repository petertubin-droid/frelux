import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Batch 40: the AI photo estimator as a visitor uses it. The vision call is
// mocked; everything after it (review, adjust, price) runs the real page.

const market = vi.hoisted(() => ({
  code: "NG",
  name: "Nigeria",
}));

vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => {
      const real = actual.useMarket();
      return {
        ...real,
        market: {
          ...(real.market ?? {}),
          marketCode: market.code,
          countryName: market.name,
        },
      };
    },
  };
});

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    supabase: new Proxy(actual.supabase as object, {
      get(target, prop, receiver) {
        if (prop === "functions") return { invoke };
        return Reflect.get(target, prop, receiver);
      },
    }),
  };
});

vi.mock("@/lib/estimation-access", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/estimation-access")>();
  return {
    ...actual,
    fetchEstimationAccessConfig: vi.fn(async () => ({ enabled: true })),
    getEstimationUsageStatus: vi.fn(async () => ({ remaining: 3 })),
    checkEstimationAccess: vi.fn(() => ({ allowed: true, reason: "free" })),
  };
});

vi.mock("@/lib/learning/learning-client", () => ({
  recordExtractionCorrection: vi.fn(async () => undefined),
}));

vi.mock("@/lib/estimation/build-to-roof-engine", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/lib/estimation/build-to-roof-engine")
    >();
  return {
    ...actual,
    calculateBuildToRoof: vi.fn(actual.calculateBuildToRoof),
  };
});

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({
    user: null,
    loading: false,
    isAdmin: false,
    isPaid: false,
  })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/rewards-integration", () => ({
  trackAiPhotoEstimatorRewards: vi.fn(),
}));
vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import ImageEstimator from "@/pages/ImageEstimator";
import { calculateBuildToRoof } from "@/lib/estimation/build-to-roof-engine";
import { recordExtractionCorrection } from "@/lib/learning/learning-client";

// jsdom never decodes images or draws on a canvas. The page shrinks the photo
// to 1024 px before sending it, so give it an image that loads and a canvas
// that returns a JPEG.
class LoadingImage {
  width = 2048;
  height = 1024;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_v: string) {
    setTimeout(() => this.onload?.(), 0);
  }
}

// What the function returns: the reading merged into a complete NG input.
const aiInput = {
  project_name: "AI-Estimated Building",
  location: "Abuja",
  market_code: "NG",
  building_type: "bungalow",
  number_of_floors: 1,
  measurement_unit: "m",
  building_length: 12,
  building_width: 10,
  floor_to_floor_height: 3,
  wall_thickness: 0.225,
  internal_wall_length: 30,
  internal_wall_thickness: 0.15,
  openings: [],
  foundation_type: "strip_footing",
  foundation_depth: 0.9,
  foundation_width: 0.6,
  footing_thickness: 0.225,
  blinding_thickness: 0.05,
  hardcore_thickness: 0.15,
  dpc_length: 100,
  block_size: "9inch",
  block_length: 18,
  block_height: 9,
  block_width: 9,
  concrete_mix_cement: 1,
  concrete_mix_sand: 2,
  concrete_mix_granite: 4,
  mortar_mix_cement: 1,
  mortar_mix_sand: 6,
  roof_type: "gable",
  roof_pitch_degrees: 30,
  roof_overhang: 0.6,
  roofing_material: "long_span_aluminium",
  structural_members: [],
  has_engineer_schedule: false,
  contingency_percent: 5,
};

function analysisResponse() {
  return {
    data: {
      // No notes or warnings: the review screen must still open.
      analysis: { ai_confidence: "moderate" },
      estimateInput: { ...aiInput },
      savedId: null,
      fieldSources: {},
      needsConfirmation: [],
    },
    error: null,
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ImageEstimator />
    </MemoryRouter>,
  );
}

function photo(name = "house.jpg", type = "image/jpeg", bytes = 2048) {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: bytes });
  return file;
}

async function choosePhoto(file = photo()) {
  fireEvent.change(screen.getByLabelText("Building photo"), {
    target: { files: [file] },
  });
}

const realImage = globalThis.Image;

beforeEach(() => {
  vi.clearAllMocks();
  market.code = "NG";
  market.name = "Nigeria";
  globalThis.Image = LoadingImage as unknown as typeof Image;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
    "data:image/jpeg;base64,small",
  );
});

afterEach(() => {
  globalThis.Image = realImage;
  vi.restoreAllMocks();
});

describe("ImageEstimator behaviour", () => {
  it("refuses a file that is not a photo, and a photo over 10 MB", async () => {
    renderPage();
    await choosePhoto(photo("plan.pdf", "application/pdf"));
    expect(
      await screen.findByText("Please select an image file (JPG, PNG)."),
    ).toBeInTheDocument();

    await choosePhoto(photo("big.jpg", "image/jpeg", 11 * 1024 * 1024));
    expect(
      await screen.findByText("Image must be under 10MB."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /analyze building/i }),
    ).not.toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("sends the 1024 px copy with the visitor's market and country, not Nigeria", async () => {
    market.code = "GB";
    market.name = "United Kingdom";
    invoke.mockResolvedValue(analysisResponse());
    renderPage();
    await choosePhoto();
    fireEvent.click(
      await screen.findByRole("button", { name: /analyze building/i }),
    );

    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    const [fn, options] = invoke.mock.calls[0];
    expect(fn).toBe("ai-building-estimation");
    expect(options.body).toMatchObject({
      imageDataUrl: "data:image/jpeg;base64,small",
      market: "GB",
      location: "United Kingdom",
      projectName: "AI-Estimated Building",
    });
  });

  it("prices the figures the visitor corrected and records each correction", async () => {
    invoke.mockResolvedValue(analysisResponse());
    renderPage();
    await choosePhoto();
    fireEvent.change(await screen.findByLabelText(/^location$/i), {
      target: { value: "Abuja" },
    });
    fireEvent.click(screen.getByRole("button", { name: /analyze building/i }));

    const length = await screen.findByLabelText("Length (m)");
    expect(length).toHaveValue(12);
    expect(invoke.mock.calls[0][1].body.location).toBe("Abuja");

    fireEvent.change(length, { target: { value: "15" } });
    fireEvent.change(screen.getByLabelText("Floors"), {
      target: { value: "2" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /generate full cost estimate/i }),
    );

    await waitFor(() => expect(calculateBuildToRoof).toHaveBeenCalledTimes(1));
    expect(vi.mocked(calculateBuildToRoof).mock.calls[0][0]).toMatchObject({
      building_length: 15,
      building_width: 10,
      number_of_floors: 2,
    });
    const corrections = vi
      .mocked(recordExtractionCorrection)
      .mock.calls.map(([c]) => [c.field, c.aiValue, c.userValue]);
    expect(corrections).toEqual(
      expect.arrayContaining([
        ["building_length", 12, 15],
        ["number_of_floors", 1, 2],
      ]),
    );
    // Untouched readings are not reported as corrections.
    expect(corrections.map(([f]) => f)).not.toContain("building_width");
    expect(await screen.findByTestId("estimate-total")).toBeInTheDocument();
  });

  it("says the daily limit is used up, prices nothing, and Try Again returns to the photo", async () => {
    invoke.mockResolvedValue({
      data: { error: "limit", code: "USAGE_LIMIT_REACHED" },
      error: null,
    });
    renderPage();
    await choosePhoto();
    fireEvent.click(
      await screen.findByRole("button", { name: /analyze building/i }),
    );

    expect(
      (
        await screen.findAllByText(
          "You have used all your free image estimations for today. Come back tomorrow!",
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(calculateBuildToRoof).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(
      await screen.findByRole("button", { name: /analyze building/i }),
    ).toBeInTheDocument();
  });
});
