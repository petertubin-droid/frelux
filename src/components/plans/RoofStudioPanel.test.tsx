/**
 * The roof card: the four settings, the drawing it makes, the take-off and its
 * prices, driven the way a visitor drives them.
 *
 * The card is where the four stage-2 settings live and where stage 4 shows its
 * work, so these tests check that each setting is written to the drawing with
 * the others intact, that the figures follow, that the drawing is readable by a
 * screen reader, and that no price appears without the price book behind it.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

const resolveRoofTakeoffRates = vi.fn();
const sheetToPngBlob = vi.fn();
const sheetsToPdfBlob = vi.fn();
const downloadBlob = vi.fn();

vi.mock("@/lib/plans/roof-rates", () => ({
  resolveRoofTakeoffRates: (...args: unknown[]) =>
    resolveRoofTakeoffRates(...args),
}));
vi.mock("@/lib/plans/plan-export", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/plans/plan-export")>();
  return {
    ...actual,
    sheetToPngBlob: (...args: unknown[]) => sheetToPngBlob(...args),
    sheetsToPdfBlob: (...args: unknown[]) => sheetsToPdfBlob(...args),
    downloadBlob: (...args: unknown[]) => downloadBlob(...args),
  };
});

const { default: RoofStudioPanel } = await import("./RoofStudioPanel");

import type { PresetDocument, PresetRoom } from "@/lib/plans/preset-document";

const room = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
): PresetRoom =>
  ({
    id,
    name: id,
    spaceType: "bedroom",
    x,
    y,
    w,
    h,
    ceilingM: 3,
    doors: 1,
    windows: 1,
    floor: 0,
  }) as PresetRoom;

const drawing = (roof?: PresetDocument["roof"]): PresetDocument =>
  ({
    id: "plan-1",
    name: "12 Adeola Street",
    marketCode: "NG",
    rooms: [room("a", 0, 0, 10, 4)],
    walls: [],
    roof,
  }) as unknown as PresetDocument;

const rates = {
  rates: {
    covering: 6500,
    "ridge-caps": 3500,
    "hip-caps": 3500,
    "timber-per-m": 1200,
    "fascia-per-meter": 2800,
    "roofing-screws-per-piece": 120,
  },
  missing: [],
  borrowed: [],
};

const renderPanel = (
  document: PresetDocument,
  props: Partial<Parameters<typeof RoofStudioPanel>[0]> = {},
) => {
  const onRoofChange = vi.fn();
  const view = render(
    <RoofStudioPanel
      document={document}
      marketCode="NG"
      onRoofChange={onRoofChange}
      {...props}
    />,
  );
  return { ...view, onRoofChange };
};

beforeEach(() => {
  vi.clearAllMocks();
  resolveRoofTakeoffRates.mockResolvedValue(rates);
  sheetToPngBlob.mockResolvedValue(new Blob(["png"], { type: "image/png" }));
  sheetsToPdfBlob.mockResolvedValue(
    new Blob(["pdf"], { type: "application/pdf" }),
  );
});

describe("the four roof settings", () => {
  it("opens on a hip roof at 25° with a 750 mm overhang and 0.45 mm longspan", () => {
    renderPanel(drawing());
    expect(
      (screen.getByLabelText("Roof style") as HTMLSelectElement).value,
    ).toBe("hip");
    expect((screen.getByLabelText("Pitch") as HTMLInputElement).value).toBe(
      "25",
    );
    expect(
      (screen.getByLabelText("Eaves overhang") as HTMLInputElement).value,
    ).toBe("750");
    expect(
      (screen.getByLabelText("Roofing material") as HTMLSelectElement).value,
    ).toBe("longspan-045");
  });

  it("reads the settings the drawing already carries", () => {
    renderPanel(
      drawing({
        style: "gable",
        pitchDeg: 35,
        overhangMm: 600,
        material: "stone-coated",
      }),
    );
    expect(
      (screen.getByLabelText("Roof style") as HTMLSelectElement).value,
    ).toBe("gable");
    expect((screen.getByLabelText("Pitch") as HTMLInputElement).value).toBe(
      "35",
    );
    expect(
      (screen.getByLabelText("Eaves overhang") as HTMLInputElement).value,
    ).toBe("600");
  });

  it("writes each setting with the others kept", () => {
    const { onRoofChange } = renderPanel(drawing());
    fireEvent.change(screen.getByLabelText("Roof style"), {
      target: { value: "mono" },
    });
    expect(onRoofChange).toHaveBeenLastCalledWith({
      style: "mono",
      pitchDeg: 25,
      overhangMm: 750,
      material: "longspan-045",
    });
    fireEvent.change(screen.getByLabelText("Pitch"), {
      target: { value: "30" },
    });
    expect(onRoofChange).toHaveBeenLastCalledWith({
      style: "hip",
      pitchDeg: 30,
      overhangMm: 750,
      material: "longspan-045",
    });
    fireEvent.change(screen.getByLabelText("Eaves overhang"), {
      target: { value: "900" },
    });
    expect(onRoofChange).toHaveBeenLastCalledWith({
      style: "hip",
      pitchDeg: 25,
      overhangMm: 900,
      material: "longspan-045",
    });
    fireEvent.change(screen.getByLabelText("Roofing material"), {
      target: { value: "longspan-055" },
    });
    expect(onRoofChange).toHaveBeenLastCalledWith({
      style: "hip",
      pitchDeg: 25,
      overhangMm: 750,
      material: "longspan-055",
    });
  });

  it("offers the four styles and the materials of every market", () => {
    renderPanel(drawing());
    const styles = within(screen.getByLabelText("Roof style")).getAllByRole(
      "option",
    );
    expect(styles.map((option) => option.textContent)).toEqual([
      "Hip roof",
      "Gable roof",
      "Mono-pitch",
      "Flat / parapet",
    ]);
    const materials = within(
      screen.getByLabelText("Roofing material"),
    ).getAllByRole("option");
    expect(materials.map((option) => option.textContent)).toEqual([
      "Longspan aluminium 0.45 mm",
      "Longspan aluminium 0.55 mm",
      "Stone-coated steel tiles (Gerard / Milano)",
      "Asphalt shingles",
      "Concrete interlocking tiles",
      "Natural slate",
      "Concrete slab",
    ]);
  });
});

describe("the figures follow the settings", () => {
  it("announces the areas and lengths in a live region", () => {
    renderPanel(drawing());
    const summary = screen.getByTestId("roof-summary");
    expect(summary).toHaveAttribute("role", "status");
    expect(summary).toHaveAttribute("aria-live", "polite");
    // 11.5 × 5.5 m eaves outline: 63.25 m² in plan, 69.79 m² of slope, a 6.00 m
    // ridge, 16.38 m of hip and a 1.28 m rise.
    expect(summary).toHaveTextContent("63.3 m² in plan");
    expect(summary).toHaveTextContent("69.8 m² of slope");
    expect(summary).toHaveTextContent("ridge 6.00 m");
    expect(summary).toHaveTextContent("hip 16.38 m");
    expect(summary).toHaveTextContent("rise 1.28 m");
  });

  it("changes the rise when the pitch changes", () => {
    const { rerender, onRoofChange } = renderPanel(drawing());
    fireEvent.change(screen.getByLabelText("Pitch"), {
      target: { value: "45" },
    });
    expect(onRoofChange).toHaveBeenCalled();
    rerender(
      <RoofStudioPanel
        document={drawing({ style: "hip", pitchDeg: 45, overhangMm: 750 })}
        marketCode="NG"
        onRoofChange={onRoofChange}
      />,
    );
    // 2.75 m half span at 45° is a 2.75 m rise.
    expect(screen.getByTestId("roof-summary")).toHaveTextContent("rise 2.75 m");
  });

  it("gives a flat roof no ridge and says the deck is the plan area", () => {
    renderPanel(drawing({ style: "flat", pitchDeg: 25, overhangMm: 750 }));
    const summary = screen.getByTestId("roof-summary");
    expect(summary).toHaveTextContent("ridge 0.00 m");
    expect(summary).toHaveTextContent("valley 0.00 m");
    expect(screen.getByTestId("roof-takeoff")).toHaveTextContent(
      "Flat roof deck",
    );
  });
});

describe("the take-off", () => {
  it("lists the measured lines with their quantities and units", () => {
    renderPanel(drawing());
    const table = screen.getByTestId("roof-takeoff");
    expect(table).toHaveTextContent("Longspan aluminium 0.45 mm, sheets");
    expect(table).toHaveTextContent("Ridge caps");
    expect(table).toHaveTextContent("Hip caps");
    expect(table).toHaveTextContent("Fascia board");
    expect(table).toHaveTextContent("Rafters");
    expect(table).toHaveTextContent("29 no");
    expect(table).toHaveTextContent("6 m");
  });

  it("prices the lines from the book and adds them up", async () => {
    renderPanel(drawing());
    // 29 sheets at ₦6,500 is ₦188,500; the ridge and hips add ₦3,500 a metre.
    await vi.waitFor(() =>
      expect(screen.getByTestId("roof-takeoff")).toHaveTextContent("188,500"),
    );
    expect(screen.getByTestId("roof-total").textContent).not.toBe("—");
    expect(screen.getByTestId("roof-total").textContent).toMatch(/\d/);
  });

  it("shows an unpriced line as no price rather than a zero", async () => {
    resolveRoofTakeoffRates.mockResolvedValue({
      rates: { covering: 6500 },
      missing: ["ridge-caps"],
      borrowed: [],
    });
    renderPanel(drawing());
    await vi.waitFor(() =>
      expect(screen.getAllByText(/no price/).length).toBeGreaterThan(0),
    );
    const table = screen.getByTestId("roof-takeoff");
    expect(table).toHaveTextContent("no price");
    // The book here prices only the covering: the gutter is counted, not costed.
    expect(table).toHaveTextContent("Rainwater gutter");
  });

  it("says so when the price book cannot be read", async () => {
    resolveRoofTakeoffRates.mockRejectedValue(new Error("offline"));
    renderPanel(drawing());
    await screen.findByText(/price book could not be read/i);
  });

  it("keeps the arithmetic available in words", () => {
    renderPanel(drawing());
    fireEvent.click(screen.getByText(/How the roof was measured/));
    expect(
      screen.getByText(/the true sloped area is 69\.79 m²/),
    ).toBeInTheDocument();
  });
});

describe("the roof plan layer", () => {
  it("is off until asked for, and then draws a described picture", () => {
    renderPanel(drawing());
    const toggle = screen.getByRole("button", { name: "Show roof plan" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(toggle).toHaveAttribute("aria-controls", "roof-plan-layer");
    fireEvent.click(toggle);
    expect(
      screen.getByRole("button", { name: "Hide roof plan" }),
    ).toHaveAttribute("aria-pressed", "true");
    const picture = screen.getByRole("img", { name: /Roof plan|12 Adeola/ });
    expect(picture.tagName.toLowerCase()).toBe("svg");
    // The sheet's own title and description are inside the SVG.
    expect(picture.querySelector("desc")?.textContent).toMatch(
      /hip roof at 25 degrees/,
    );
    expect(screen.getByTestId("roof-plan-description")).toHaveTextContent(
      /4 hips totalling 16\.38 metres/,
    );
  });

  it("hands the layer to the page when the page controls it", () => {
    const onShowPlanChange = vi.fn();
    renderPanel(drawing(), { showPlan: false, onShowPlanChange });
    fireEvent.click(screen.getByRole("button", { name: "Show roof plan" }));
    expect(onShowPlanChange).toHaveBeenCalledWith(true);
  });

  it("exports the drawing as a PNG and as a PDF", async () => {
    renderPanel(drawing(), { showPlan: true });
    fireEvent.click(screen.getByRole("button", { name: "Download PNG" }));
    await vi.waitFor(() => expect(downloadBlob).toHaveBeenCalled());
    expect(sheetToPngBlob).toHaveBeenCalled();
    expect(downloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      "12-adeola-street-roof-plan.png",
    );
    fireEvent.click(screen.getByRole("button", { name: "Download PDF" }));
    await vi.waitFor(() => expect(sheetsToPdfBlob).toHaveBeenCalled());
    expect(downloadBlob).toHaveBeenLastCalledWith(
      expect.any(Blob),
      "12-adeola-street-roof-plan.pdf",
    );
  });

  it("reports a failed export instead of pretending it worked", async () => {
    sheetToPngBlob.mockRejectedValue(new Error("The PNG could not be made."));
    renderPanel(drawing(), { showPlan: true });
    fireEvent.click(screen.getByRole("button", { name: "Download PNG" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The PNG could not be made.");
  });

  it("prints at a stated scale", () => {
    renderPanel(drawing(), { showPlan: true });
    expect(screen.getByText(/Prints at 1:/)).toBeInTheDocument();
  });
});

describe("a lean-to over a lower veranda", () => {
  const duplex = (): PresetDocument =>
    ({
      ...drawing(),
      rooms: [
        room("living", 0, 0, 10, 6),
        { ...room("upstairs", 0, 0, 10, 6), floor: 1 },
        { ...room("Veranda", 0, 6, 10, 3), spaceType: "veranda" },
      ],
    }) as unknown as PresetDocument;

  it("lists the lean-to's own quantities under the main roof", async () => {
    renderPanel(duplex());
    const group = await screen.findByTestId("roof-lean-to-Veranda");
    expect(group).toHaveTextContent("Lean-to over Veranda");
    expect(group).toHaveTextContent("15°");
    expect(screen.getByTestId("roof-line-Veranda-rafters")).toBeInTheDocument();
    expect(screen.queryByTestId("roof-line-Veranda-tie-beams")).toBeNull();
  });

  it("counts the lean-to in the roof total", async () => {
    const plain = renderPanel(drawing());
    await vi.waitFor(() =>
      expect(screen.getByTestId("roof-total").textContent).toMatch(/\d/),
    );
    plain.unmount();
    const single = (): PresetDocument =>
      ({
        ...drawing(),
        rooms: [
          room("living", 0, 0, 10, 6),
          { ...room("upstairs", 0, 0, 10, 6), floor: 1 },
        ],
      }) as unknown as PresetDocument;
    const amount = (text: string | null) =>
      Number((text ?? "").replace(/[^\d.]/g, ""));
    const a = renderPanel(single());
    await vi.waitFor(() =>
      expect(screen.getByTestId("roof-total").textContent).toMatch(/\d/),
    );
    const withoutPorch = amount(screen.getByTestId("roof-total").textContent);
    a.unmount();
    renderPanel(duplex());
    await vi.waitFor(() =>
      expect(screen.getByTestId("roof-total").textContent).toMatch(/\d/),
    );
    await vi.waitFor(() =>
      expect(
        amount(screen.getByTestId("roof-total").textContent),
      ).toBeGreaterThan(withoutPorch),
    );
  });

  it("a bungalow's veranda is under the main roof, with no lean-to", async () => {
    renderPanel({
      ...drawing(),
      rooms: [
        room("living", 0, 0, 10, 6),
        { ...room("v", 0, 6, 10, 3), spaceType: "veranda" },
      ],
    } as unknown as PresetDocument);
    await screen.findByTestId("roof-takeoff");
    expect(screen.queryByTestId("roof-lean-to-v")).toBeNull();
  });
});
