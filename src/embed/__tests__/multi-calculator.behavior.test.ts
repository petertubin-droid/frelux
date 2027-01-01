/**
 * The embeddable multi-calculator, driven as a reader uses it: pick a
 * calculator from the selector, type the job, press Calculate, read the
 * quantities. Figures are held to the engines and to hand-worked sums.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import {
  computeConcrete,
  computePaving,
  computePlaster,
  mountEmbedCalculators,
} from "@/embed/multi-calculator";
import { EMBED_HEIGHT_MESSAGE } from "@/embed/embed-config";
import { calculateConcreteTakeoff } from "@/lib/estimation/advanced-takeoff-engine";
import { calculatePavingTakeoff } from "@/lib/estimation/paving-standalone-engine";
import { CEMENT_BAG_KG } from "@/config/cement-bag";

let root: HTMLElement;
let post: { postMessage: ReturnType<typeof vi.fn> };
let handle: ReturnType<typeof mountEmbedCalculators> | null = null;

beforeEach(() => {
  root = document.createElement("main");
  document.body.append(root);
  post = { postMessage: vi.fn() };
});
afterEach(() => {
  handle?.destroy();
  handle = null;
  root.remove();
});

const mount = (opts: Parameters<typeof mountEmbedCalculators>[1] = {}) => {
  handle = mountEmbedCalculators(root, { market: "NG", postTarget: post as never, ...opts });
  return handle;
};
const picker = () => screen.getByRole("group", { name: "Calculator" });
const pick = (name: string) => within(picker()).getByRole("button", { name });
const visiblePanel = () => [...root.querySelectorAll<HTMLElement>(".fx-panel")].find((p) => !p.hidden)!;
const result = (term: string) => {
  const region = within(visiblePanel()).getByRole("region", { name: "Results" });
  const dt = within(region).getByText(term, { selector: "dt" });
  return dt.nextElementSibling!.textContent!;
};

describe("selector", () => {
  it("lists all four calculators and opens on blocks", () => {
    mount();
    const names = within(picker()).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["Blocks", "Concrete", "Plaster", "Paving"]);
    expect(pick("Blocks")).toHaveAttribute("aria-pressed", "true");
    expect(within(visiblePanel()).getByRole("heading", { name: "Block and cement calculator" })).toBeTruthy();
  });

  it("switches calculators and keeps what the reader typed", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(pick("Concrete"));
    expect(pick("Concrete")).toHaveAttribute("aria-pressed", "true");
    expect(pick("Blocks")).toHaveAttribute("aria-pressed", "false");
    const panel = visiblePanel();
    expect(within(panel).getByRole("heading", { name: "Concrete calculator" })).toBeTruthy();
    await user.type(within(panel).getByLabelText("Length (m)"), "6");
    await user.click(pick("Paving"));
    await user.click(pick("Concrete"));
    expect((within(visiblePanel()).getByLabelText("Length (m)") as HTMLInputElement).value).toBe("6");
    // Only one panel is ever visible.
    expect([...root.querySelectorAll(".fx-panel")].filter((p) => !(p as HTMLElement).hidden)).toHaveLength(1);
  });

  it("shows only the calculators chosen, in selector order, opening where asked", () => {
    mount({ calcs: ["paving", "concrete"], calc: "paving" });
    const names = within(picker()).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["Concrete", "Paving"]);
    expect(pick("Paving")).toHaveAttribute("aria-pressed", "true");
  });

  it("hides the selector when only one calculator is included", () => {
    mount({ calcs: ["plaster"] });
    expect(screen.queryByRole("group", { name: "Calculator" })).toBeNull();
    expect(within(visiblePanel()).getByRole("heading", { name: "Plaster and render calculator" })).toBeTruthy();
  });

  it("reports the frame height from the host, once per change, and the block panel does not post its own", () => {
    mount();
    for (const call of post.postMessage.mock.calls) expect(call[0].type).toBe(EMBED_HEIGHT_MESSAGE);
    // In a layout-free DOM every height is 0, so exactly one message is sent.
    expect(post.postMessage).toHaveBeenCalledTimes(1);
  });

  it("cleans up the host on destroy", () => {
    const h = mount({ accent: "#ff0000" });
    expect(root.style.getPropertyValue("--fx-accent")).toBe("#ff0000");
    h.destroy();
    handle = null;
    expect(root.textContent).toBe("");
    expect(root.classList.contains("fxm")).toBe(false);
    expect(root.style.getPropertyValue("--fx-accent")).toBe("");
  });
});

describe("concrete", () => {
  it("works a 6 x 4 m slab at 150 mm by hand and matches the engine", async () => {
    const user = userEvent.setup();
    mount({ calc: "concrete" });
    const panel = visiblePanel();
    await user.type(within(panel).getByLabelText("Length (m)"), "6");
    await user.type(within(panel).getByLabelText("Width (m)"), "4");
    await user.type(within(panel).getByLabelText("Thickness (mm)"), "150");
    await user.click(within(panel).getByRole("button", { name: "Calculate" }));
    // 6 x 4 x 0.15 = 3.6 m3, plus 5% = 3.78 m3.
    expect(result("Concrete to order")).toBe("3.78 m³");
    const engine = calculateConcreteTakeoff({
      elementType: "slab", lengthM: 6, widthM: 4, depthM: 0.15,
      cementParts: 1, sandParts: 2, aggregateParts: 4, wastePercent: 5, cementBagMassKg: CEMENT_BAG_KG.NG,
    }).data!;
    expect(result(`Cement (${CEMENT_BAG_KG.NG} kg bags)`)).toBe(`${engine.cementBagsToBuy} bags`);
    expect(engine.cementBagsToBuy).toBeGreaterThan(0);
  });

  it("takes feet and inches for the US and gives cubic yards too", () => {
    // 20 x 12 ft at 4 in = 80 ft3 = 2.265 m3; with 5% = 2.378 m3 = 3.11 yd3.
    const out = computeConcrete({ length: "20", width: "12", depth: "4", waste: "" }, "US", "ft");
    expect(out.errors).toEqual([]);
    expect(out.items[0].value).toBe("2.38 m³ (3.11 yd³)");
  });

  it("names every missing or impossible figure", async () => {
    const user = userEvent.setup();
    mount({ calc: "concrete" });
    const panel = visiblePanel();
    await user.type(within(panel).getByLabelText("Width (m)"), "-2");
    await user.click(within(panel).getByRole("button", { name: "Calculate" }));
    const alert = within(panel).getByRole("alert");
    expect(alert).toHaveTextContent("Enter the length (m).");
    expect(alert).toHaveTextContent("The width (m) must be more than 0.");
    expect(alert).toHaveTextContent("Enter the thickness (mm).");
    expect(within(panel).getByLabelText("Width (m)")).toHaveAttribute("aria-invalid", "true");
    expect(within(panel).queryByRole("region", { name: "Results" })).toBeNull();
  });
});

describe("plaster", () => {
  it("sizes 100 m2 of inside plaster with the market's bag", () => {
    const out = computePlaster({ area: "100", type: "internal_plaster", coats: "1", thickness: "", waste: "" }, "NG", "m");
    expect(out.errors).toEqual([]);
    expect(out.items[0].value).toBe("100 m²");
    expect(out.items[1].label).toBe(`Cement (${CEMENT_BAG_KG.NG} kg bags)`);
    expect(Number.parseInt(out.items[1].value, 10)).toBeGreaterThan(0);
  });

  it("converts square feet", () => {
    const out = computePlaster({ area: "1076.39", type: "internal_plaster", coats: "1" }, "US", "ft");
    expect(out.items[0].value).toBe("100 m²");
  });

  it("rejects a thickness outside 3 to 50 mm", () => {
    const out = computePlaster({ area: "10", thickness: "80" }, "NG", "m");
    expect(out.errors[0]).toEqual({ field: "thickness", message: "The thickness (mm) must be between 3 and 50." });
  });
});

describe("paving", () => {
  it("matches the paving engine for a 40 m2 herringbone drive", () => {
    const out = computePaving({ area: "40", pattern: "herringbone" }, "GB", "m");
    const engine = calculatePavingTakeoff({ marketCode: "GB", areaM2: 40, paverLengthMm: 200, paverWidthMm: 100, layingPattern: "herringbone", subbaseDepthMm: 150 });
    expect(out.items[0].value).toBe(engine.paversRequired.toLocaleString("en"));
    // 40 / (0.203 x 0.103) = 1,913 pavers, x 1.10 for herringbone cuts = 2,105.
    expect(engine.paversRequired).toBe(2105);
    expect(out.items[0].note).toContain("10% for cuts");
  });

  it("clears results when the reader changes units, so old figures never show in the wrong unit", async () => {
    const user = userEvent.setup();
    mount({ calc: "paving" });
    const panel = visiblePanel();
    await user.type(within(panel).getByLabelText("Area to pave (m²)"), "40");
    await user.click(within(panel).getByRole("button", { name: "Calculate" }));
    expect(within(panel).getByRole("region", { name: "Results" })).toBeTruthy();
    await user.selectOptions(within(panel).getByLabelText("Measure in"), "ft");
    expect(within(panel).queryByRole("region", { name: "Results" })).toBeNull();
    expect(within(panel).getByLabelText("Area to pave (ft²)")).toBeTruthy();
  });
});
