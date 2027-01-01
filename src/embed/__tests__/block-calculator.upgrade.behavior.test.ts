/**
 * The upgraded embed, driven as a reader uses it: wall by wall, their own door
 * sizes, mortar and wall build, their own prices, live updates, copy, print,
 * start again, and the publisher's prefill, theme and colour.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import {
  MAX_WALLS,
  calculateBlocks,
  costFromPrices,
  mountBlockCalculator,
  type MountOptions,
} from "@/embed/block-calculator";
import { calculateMasonryTakeoff, resolveMarketMasonryConfig } from "@/lib/estimation/masonry-standalone-engine";

let root: HTMLElement;
let handle: ReturnType<typeof mountBlockCalculator>;
const mount = (opts: MountOptions = {}) => {
  handle = mountBlockCalculator(root, { market: "NG", postTarget: null, ...opts });
  return handle;
};
const results = () => screen.getByRole("region", { name: "Results" });
const blocks = () => results().querySelector(".fx-item dd")!.textContent;
const resultValue = (term: RegExp) =>
  within(results()).getByText(term, { selector: "dt" }).parentElement!.querySelector("dd")!.textContent;
const type = async (user: ReturnType<typeof userEvent.setup>, label: string | RegExp, value: string) => {
  const input = screen.getByLabelText(label);
  await user.clear(input);
  if (value) await user.type(input, value);
};
const calc = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Calculate" }));

beforeEach(() => {
  root = document.createElement("main");
  document.body.append(root);
});
afterEach(() => {
  handle?.destroy();
  root.remove();
});

describe("wall by wall", () => {
  it("adds walls of different heights and matches the engine on the summed face", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByLabelText("Wall by wall"));
    expect(screen.queryByLabelText(/Total wall length/)).not.toBeVisible();
    await type(user, "Wall 1 length (m)", "10");
    await type(user, "Wall 1 height (m)", "3");
    await user.click(screen.getByRole("button", { name: "Add a wall" }));
    // A new wall starts at the previous wall's height.
    expect(screen.getByLabelText("Wall 2 height (m)")).toHaveValue("3");
    await type(user, "Wall 2 length (m)", "6");
    await type(user, "Wall 2 height (m)", "2.7");
    expect(screen.getByText(/2 of 2 walls measured, 46.2 m²/)).toBeInTheDocument();
    await calc(user);

    // Hand check: 10 x 3 + 6 x 2.7 = 46.2 m².
    const engine = calculateMasonryTakeoff({
      marketCode: "NG",
      wallLengthM: 46.2,
      wallHeightM: 1,
      lengthUnit: "m",
      wastePercent: 5,
      leafCount: 1,
    });
    expect(engine.grossWallAreaM2).toBeCloseTo(46.2, 6);
    expect(blocks()).toBe(engine.unitsRequiredGross.toLocaleString("en"));
    expect(resultValue(/Cement/)).toBe(`${engine.cementBagsRequired} bags`);
    expect(results()).toHaveTextContent("2 walls, 46.2 m²");
  });

  it("renumbers after a removal, keeps one wall, and stops at the cap", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByLabelText("Wall by wall"));
    expect(screen.getByRole("button", { name: "Remove wall 1" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Add a wall" }));
    await user.click(screen.getByRole("button", { name: "Add a wall" }));
    await type(user, "Wall 3 length (m)", "7");
    await user.click(screen.getByRole("button", { name: "Remove wall 2" }));
    expect(screen.getByLabelText("Wall 2 length (m)")).toHaveValue("7");
    expect(screen.queryByLabelText("Wall 3 length (m)")).toBeNull();
    for (let i = 2; i < MAX_WALLS; i++) await user.click(screen.getByRole("button", { name: "Add a wall" }));
    const capped = screen.getByRole("button", { name: `Up to ${MAX_WALLS} walls` });
    expect(capped).toBeDisabled();
    expect(screen.getAllByRole("listitem").length).toBe(MAX_WALLS);
  });

  it("names the wall that is missing a height and focuses it", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByLabelText("Wall by wall"));
    await type(user, "Wall 1 length (m)", "10");
    await type(user, "Wall 1 height (m)", "3");
    await user.click(screen.getByRole("button", { name: "Add a wall" }));
    await type(user, "Wall 2 length (m)", "4");
    await type(user, "Wall 2 height (m)", "");
    await calc(user);
    const h2 = screen.getByLabelText("Wall 2 height (m)");
    expect(h2).toHaveFocus();
    expect(h2).toHaveAttribute("aria-invalid", "true");
    expect(h2).toHaveAccessibleDescription(/Enter the height of wall 2/);
    expect(screen.getByRole("alert")).toHaveTextContent("Fix this to calculate");
  });

  it("carries the total-mode figures into the first wall", async () => {
    const user = userEvent.setup();
    mount();
    await type(user, /Total wall length/, "12");
    await type(user, /^Wall height/, "3");
    await user.click(screen.getByLabelText("Wall by wall"));
    expect(screen.getByLabelText("Wall 1 length (m)")).toHaveValue("12");
    expect(screen.getByLabelText("Wall 1 height (m)")).toHaveValue("3");
  });
});

describe("openings, mortar and wall build", () => {
  it("deducts the door size the reader types and says so", async () => {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByText("Change door and window sizes"));
    await type(user, "Door width (m)", "1.2");
    await type(user, "Door height (m)", "2.4");
    expect(screen.getByText(/Each door is taken as 1.2 x 2.4 m/)).toBeInTheDocument();
    await type(user, /Total wall length/, "10");
    await type(user, /^Wall height/, "3");
    await type(user, "Doors", "2");
    await calc(user);
    // 30 m² less 2 x 2.88 = 24.24 m².
    expect(resultValue(/Wall area/)).toBe("24.24 m²");
  });

  it("refuses an impossible door size and opens the folded section to show it", async () => {
    const user = userEvent.setup();
    mount();
    const details = screen.getByText("Change door and window sizes").closest("details")!;
    await user.click(screen.getByText("Change door and window sizes"));
    await type(user, "Door width (m)", "0");
    await user.click(screen.getByText("Change door and window sizes"));
    expect(details.open).toBe(false);
    await type(user, /Total wall length/, "10");
    await type(user, /^Wall height/, "3");
    await calc(user);
    expect(details.open).toBe(true);
    expect(screen.getByLabelText("Door width (m)")).toHaveAccessibleDescription(/door width must be more than 0/);
  });

  it("uses the chosen mortar mix; a leaner mix needs less cement", async () => {
    const user = userEvent.setup();
    mount();
    await type(user, /Total wall length/, "50");
    await type(user, /^Wall height/, "3");
    await calc(user);
    const standard = Number(resultValue(/Cement/)!.replace(/\D/g, ""));
    await user.click(screen.getByText("Wall build and mortar"));
    await user.selectOptions(screen.getByLabelText(/Mortar mix/), "1:6");
    const lean = calculateBlocks({ market: "NG", unit: "m", length: 50, height: 3, doors: 0, windows: 0, wastePercent: 5, mortarMix: "1:6" });
    expect(resultValue(/Cement/)).toBe(`${lean.cementBagsRequired} bags`);
    expect(lean.cementBagsRequired).toBeLessThan(standard);
    expect(results()).toHaveTextContent("For 1:6 mortar");
  });

  it("follows the block's usual mix until the reader picks one", async () => {
    const config = resolveMarketMasonryConfig("NG");
    const other = config.availableUnits.find((u) => u.standardMixRatio !== config.defaultUnit.standardMixRatio);
    const user = userEvent.setup();
    mount();
    const mix = screen.getByLabelText(/Mortar mix/) as HTMLSelectElement;
    expect(mix.value).toBe(config.defaultUnit.standardMixRatio);
    if (other) {
      await user.selectOptions(screen.getByLabelText("Block or brick"), other.id);
      expect(mix.value).toBe(other.standardMixRatio);
    }
    await user.selectOptions(mix, "1:3");
    await user.selectOptions(screen.getByLabelText("Block or brick"), config.defaultUnit.id);
    expect(mix.value).toBe("1:3");
  });

  it("builds a two-leaf wall in Nigeria when asked", async () => {
    const user = userEvent.setup();
    mount();
    await type(user, /Total wall length/, "10");
    await type(user, /^Wall height/, "3");
    await calc(user);
    const single = Number(blocks()!.replace(/\D/g, ""));
    await user.selectOptions(screen.getByLabelText("Wall thickness"), "2");
    expect(results()).toHaveTextContent("(2 leaves)");
    const double = calculateBlocks({ market: "NG", unit: "m", length: 10, height: 3, doors: 0, windows: 0, wastePercent: 5, leafCount: 2 });
    expect(blocks()).toBe(double.unitsRequiredGross.toLocaleString("en"));
    expect(double.unitsRequiredGross).toBeGreaterThan(single * 1.9);
  });

  it("shows water and labour alongside the materials", async () => {
    const user = userEvent.setup();
    mount();
    await type(user, /Total wall length/, "10");
    await type(user, /^Wall height/, "3");
    await calc(user);
    expect(resultValue(/Water for mixing/)).toMatch(/About [\d,]+ litres/);
    expect(results()).toHaveTextContent(/Mason about \d+ hours/);
  });
});

describe("the reader's own prices", () => {
  it("totals blocks, cement and sand at the prices typed, in the market's currency", async () => {
    const user = userEvent.setup();
    mount();
    await type(user, /Total wall length/, "20");
    await type(user, /^Wall height/, "3");
    await user.click(screen.getByText(/Add your prices/));
    await type(user, "Price per block (NGN)", "650");
    await type(user, "Price per cement bag (NGN)", "9500");
    await type(user, "Sand price (NGN)", "25000");
    await calc(user);
    const r = calculateBlocks({ market: "NG", unit: "m", length: 20, height: 3, doors: 0, windows: 0, wastePercent: 5 });
    const expected = r.unitsRequiredGross * 650 + r.cementBagsRequired * 9500 + r.sandVolumeM3 * 25000;
    const cost = screen.getByRole("region", { name: "Cost with your prices" });
    const money = new Intl.NumberFormat("en", { style: "currency", currency: "NGN", maximumFractionDigits: 2 });
    expect(within(cost).getByRole("rowheader", { name: "Total" }).parentElement).toHaveTextContent(money.format(expected).replace(/\u00a0/g, " "));
    expect(cost).toHaveTextContent("Prices you entered, not FRELUX market prices.");
    expect(cost).not.toHaveTextContent("Not priced");
  });

  it("prices sand per tonne and names what was not priced", async () => {
    const user = userEvent.setup();
    mount({ market: "KE" });
    await type(user, /Total wall length/, "20");
    await type(user, /^Wall height/, "3");
    await user.click(screen.getByText(/Add your prices/));
    await type(user, "Sand price (KES)", "3000");
    await user.selectOptions(screen.getByLabelText("Sand priced per"), "tonne");
    await calc(user);
    const r = calculateBlocks({ market: "KE", unit: "m", length: 20, height: 3, doors: 0, windows: 0, wastePercent: 5 });
    expect(costFromPrices(r, { block: null, cement: null, sand: 3000 }, "tonne").total).toBeCloseTo(r.sandWeightTonnes * 3000, 6);
    const cost = screen.getByRole("region", { name: "Cost with your prices" });
    expect(cost).toHaveTextContent("Not priced: blocks, cement.");
  });

  it("shows no cost box without prices, refuses a negative price, and can be turned off", async () => {
    const user = userEvent.setup();
    mount();
    await type(user, /Total wall length/, "20");
    await type(user, /^Wall height/, "3");
    await calc(user);
    expect(screen.queryByRole("region", { name: "Cost with your prices" })).toBeNull();
    await user.click(screen.getByText(/Add your prices/));
    await type(user, "Price per block (NGN)", "-5");
    await calc(user);
    expect(screen.getByLabelText("Price per block (NGN)")).toHaveAccessibleDescription(/price per block must be between 0/);
    handle.destroy();
    mount({ prices: false });
    expect(screen.queryByText(/Add your prices/)).toBeNull();
  });
});

describe("keeping the answer in step", () => {
  it("updates as the reader edits and flags boxes it cannot use", async () => {
    const user = userEvent.setup();
    mount();
    await type(user, /Total wall length/, "10");
    await type(user, /^Wall height/, "3");
    await calc(user);
    const before = blocks();
    await type(user, /^Wall height/, "6");
    const doubled = calculateBlocks({ market: "NG", unit: "m", length: 10, height: 6, doors: 0, windows: 0, wastePercent: 5 });
    expect(blocks()).toBe(doubled.unitsRequiredGross.toLocaleString("en"));
    expect(blocks()).not.toBe(before);
    await type(user, /^Wall height/, "abc");
    expect(screen.getByText(/Some boxes cannot be used yet/)).toBeVisible();
    // No focus jump while typing; the last good answer stays.
    expect(screen.getByLabelText(/^Wall height/)).toHaveFocus();
    expect(blocks()).toBe(doubled.unitsRequiredGross.toLocaleString("en"));
  });

  it("copies a plain-text summary and says when the browser blocks it", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    mount({ clipboard: { writeText } });
    await type(user, /Total wall length/, "10");
    await type(user, /^Wall height/, "3");
    await calc(user);
    await user.click(screen.getByRole("button", { name: "Copy results" }));
    const text = writeText.mock.calls[0][0] as string;
    expect(text).toContain("Block and cement calculator (Nigeria)");
    expect(text).toContain(`Cement (${resolveMarketMasonryConfig("NG").cementBagWeightKg} kg bags)`);
    expect(text).toContain("freluxtools.com");
    expect(await screen.findByRole("status")).toHaveTextContent("Results copied.");

    handle.destroy();
    mount({ clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    await type(user, /Total wall length/, "10");
    await type(user, /^Wall height/, "3");
    await calc(user);
    await user.click(screen.getByRole("button", { name: "Copy results" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/blocked copying/);
  });

  it("prints, links to the full takeoff, and starts again from a clean form", async () => {
    const user = userEvent.setup();
    const print = vi.fn();
    mount({ print });
    await user.selectOptions(screen.getByLabelText("Measure in"), "ft");
    await type(user, /Total wall length/, "30");
    await type(user, /^Wall height/, "9");
    await calc(user);
    await user.click(screen.getByRole("button", { name: "Print" }));
    expect(print).toHaveBeenCalledOnce();
    const full = screen.getByRole("link", { name: "Open the full takeoff on FRELUX" });
    expect(full).toHaveAttribute("target", "_blank");
    expect(new URL(full.getAttribute("href")!).pathname).toBe("/masonry-calculator");

    await user.click(screen.getByRole("button", { name: "Start again" }));
    expect(screen.getByLabelText("Measure in")).toHaveValue("m");
    expect(screen.getByLabelText("Total wall length (m)")).toHaveValue("");
    expect(screen.getByLabelText("Total wall length (m)")).toHaveFocus();
    expect(screen.queryByRole("heading", { name: "You need" })).toBeNull();
  });
});

describe("publisher settings", () => {
  it("calculates at once from a prefilled wall", () => {
    mount({ prefill: { length: "40", height: "3", doors: "2" } });
    const r = calculateBlocks({ market: "NG", unit: "m", length: 40, height: 3, doors: 2, windows: 0, wastePercent: 5 });
    expect(blocks()).toBe(r.unitsRequiredGross.toLocaleString("en"));
  });

  it("opens wall by wall from ?walls= and ignores an unknown block", () => {
    mount({ prefill: { walls: "10x3,6x2.7", block: "not-a-block" } });
    expect(screen.getByLabelText("Wall by wall")).toBeChecked();
    expect(screen.getByLabelText("Wall 2 height (m)")).toHaveValue("2.7");
    expect(screen.getByLabelText("Block or brick")).toHaveValue(resolveMarketMasonryConfig("NG").defaultUnit.id);
    expect(results()).toHaveTextContent("2 walls, 46.2 m²");
  });

  it("marks a bad prefill without stealing the host page's focus", () => {
    const outside = document.createElement("input");
    document.body.append(outside);
    outside.focus();
    mount({ prefill: { length: "40", height: "-1" } });
    expect(screen.getByLabelText(/^Wall height/)).toHaveAttribute("aria-invalid", "true");
    expect(outside).toHaveFocus();
    expect(screen.queryByRole("heading", { name: "You need" })).toBeNull();
    outside.remove();
  });

  it("applies the theme, a readable text colour on the accent, and the unit", () => {
    mount({ theme: "dark", accent: "#ffeb3b", unit: "ft" });
    expect(root.dataset.theme).toBe("dark");
    expect(root.style.getPropertyValue("--fx-accent")).toBe("#ffeb3b");
    expect(root.style.getPropertyValue("--fx-on-accent")).toBe("#0f172a");
    expect(screen.getByLabelText("Measure in")).toHaveValue("ft");
    handle.destroy();
    mount({ accent: "red;background:url(x)" });
    expect(root.style.getPropertyValue("--fx-accent")).toBe("");
  });
});
