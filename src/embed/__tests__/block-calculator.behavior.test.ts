/**
 * The embeddable block calculator, driven the way a reader on a publisher's
 * page uses it: type the wall, press Calculate, read the blocks and bags.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import {
  calculateBlocks,
  mountBlockCalculator,
  validateInput,
} from "@/embed/block-calculator";
import { EMBED_HEIGHT_MESSAGE } from "@/embed/embed-config";
import {
  calculateMasonryTakeoff,
  resolveMarketMasonryConfig,
} from "@/lib/estimation/masonry-standalone-engine";

let root: HTMLElement;
let post: { postMessage: ReturnType<typeof vi.fn> };
let handle: ReturnType<typeof mountBlockCalculator>;

const mount = (market: string | null = "NG") => {
  handle = mountBlockCalculator(root, { market, postTarget: post as never });
  return handle;
};

const fill = async (values: Record<string, string>) => {
  const user = userEvent.setup();
  for (const [label, value] of Object.entries(values)) {
    const input = screen.getByLabelText(new RegExp(label, "i"));
    await user.clear(input);
    if (value) await user.type(input, value);
  }
  await user.click(screen.getByRole("button", { name: "Calculate" }));
  return user;
};

const resultValue = (term: RegExp) => {
  const results = screen.getByRole("region", { name: "Results" });
  const dt = within(results).getByText(term, { selector: "dt" });
  return dt.parentElement!.querySelector("dd")!.textContent;
};

/** The first result is always the block count. */
const blocksValue = () =>
  screen.getByRole("region", { name: "Results" }).querySelector(".fx-item dd")!.textContent;

beforeEach(() => {
  root = document.createElement("main");
  document.body.append(root);
  post = { postMessage: vi.fn() };
});

afterEach(() => {
  handle?.destroy();
  root.remove();
});

describe("embeddable block calculator", () => {
  it("gives the same blocks, cement and sand as the masonry engine", async () => {
    mount("NG");
    await fill({ "Total wall length": "73.2", "Wall height": "3", Doors: "6", Windows: "8" });

    const engine = calculateMasonryTakeoff({
      marketCode: "NG",
      wallLengthM: 73.2,
      wallHeightM: 3,
      wallCount: 1,
      lengthUnit: "m",
      wastePercent: 5,
      leafCount: 1,
      selectedUnitId: resolveMarketMasonryConfig("NG").defaultUnit.id,
      openings: [
        { id: "doors", description: "Doors", widthM: 0.9, heightM: 2.1, quantity: 6 },
        { id: "windows", description: "Windows", widthM: 1.2, heightM: 1.2, quantity: 8 },
      ],
    });
    // Hand check: 219.6 m² less 6 x 1.89 and 8 x 1.44 = 196.74 m² of wall.
    expect(engine.netWallAreaM2).toBeCloseTo(196.74, 2);
    expect(blocksValue()).toBe(engine.unitsRequiredGross.toLocaleString("en"));
    expect(resultValue(/Cement/)).toBe(`${engine.cementBagsRequired} bags`);
    expect(resultValue(/Sharp sand/)).toBe(
      `${engine.sandVolumeM3.toLocaleString("en", { maximumFractionDigits: 2 })} m³`,
    );
    expect(resultValue(/Wall area/)).toBe("196.74 m²");
  });

  it("names the market's own block and cement bag", () => {
    mount("NG");
    const config = resolveMarketMasonryConfig("NG");
    expect(screen.getByText(new RegExp(`${config.cementBagWeightKg} kg cement bags`))).toBeInTheDocument();
    const select = screen.getByLabelText("Block or brick") as HTMLSelectElement;
    expect(select.value).toBe(config.defaultUnit.id);
    expect(select.options.length).toBe(config.availableUnits.length);
  });

  it("uses the block the reader picks", async () => {
    const config = resolveMarketMasonryConfig("NG");
    const other = config.availableUnits.find((u) => u.id !== config.defaultUnit.id);
    if (!other) return;
    mount("NG");
    await userEvent.setup().selectOptions(screen.getByLabelText("Block or brick"), other.id);
    await fill({ "Total wall length": "10", "Wall height": "3" });
    const engine = calculateBlocks({
      market: "NG",
      unit: "m",
      length: 10,
      height: 3,
      doors: 0,
      windows: 0,
      wastePercent: 5,
      unitId: other.id,
    });
    expect(engine.unit.id).toBe(other.id);
    expect(blocksValue()).toBe(engine.unitsRequiredGross.toLocaleString("en"));
  });

  it("measures in feet for the United States and deducts feet-sized openings", async () => {
    mount("US");
    expect(screen.getByLabelText("Measure in")).toHaveValue("ft");
    expect(screen.getByText(/each door is taken as 3 x 7 ft/i)).toBeInTheDocument();
    await fill({ "Total wall length": "100", "Wall height": "10", Doors: "1" });
    const engine = calculateBlocks({
      market: "US",
      unit: "ft",
      length: 100,
      height: 10,
      doors: 1,
      windows: 0,
      wastePercent: 5,
    });
    // 1,000 ft² less a 21 ft² door = 979 ft² = 90.95 m².
    expect(engine.netWallAreaM2).toBeCloseTo(979 * 0.09290304, 1);
    expect(resultValue(/Cement/)).toBe(`${engine.cementBagsRequired} bags`);
  });

  it("switching to feet relabels the form and clears stale results", async () => {
    mount("NG");
    const user = await fill({ "Total wall length": "10", "Wall height": "3" });
    expect(screen.getByRole("heading", { name: "You need" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Measure in"), "ft");
    expect(screen.getByLabelText("Total wall length (ft)")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "You need" })).not.toBeInTheDocument();
  });

  it("lays two leaves for a British cavity wall and says so", async () => {
    mount("GB");
    await fill({ "Total wall length": "10", "Wall height": "2.5" });
    const results = screen.getByRole("region", { name: "Results" });
    expect(results).toHaveTextContent("(2 leaves)");
  });

  it("refuses a missing or impossible wall and points at the field", async () => {
    mount("NG");
    await fill({ "Total wall length": "", "Wall height": "-2", Doors: "1.5" });
    const length = screen.getByLabelText(/Total wall length/);
    expect(length).toHaveAttribute("aria-invalid", "true");
    expect(length).toHaveFocus();
    expect(length).toHaveAccessibleDescription(/Enter the total wall length/);
    expect(screen.getByLabelText(/Wall height/)).toHaveAccessibleDescription(/more than 0/);
    expect(screen.getByLabelText("Doors")).toHaveAccessibleDescription(/whole number/);
    expect(screen.getByRole("alert")).toHaveTextContent("Fix these 3 to calculate");
    expect(screen.queryByRole("heading", { name: "You need" })).not.toBeInTheDocument();

    await fill({ "Total wall length": "10", "Wall height": "3", Doors: "1" });
    expect(length).not.toHaveAttribute("aria-invalid");
    expect(screen.getByRole("alert", { hidden: true })).not.toBeVisible();
    expect(screen.getByRole("heading", { name: "You need" })).toBeInTheDocument();
  });

  it("warns when the openings are bigger than the wall instead of printing negative blocks", async () => {
    mount("NG");
    await fill({ "Total wall length": "2", "Wall height": "2", Doors: "5" });
    const results = screen.getByRole("region", { name: "Results" });
    expect(results.querySelector(".fx-notice")).not.toBeNull();
    expect(blocksValue()).toBe("0");
  });

  it("an unknown market code shows Nigeria, never placeholder geometry", () => {
    expect(mount("ZZ").market).toBe("NG");
    handle.destroy();
    expect(mount(null).market).toBe("NG");
    handle.destroy();
    expect(mount("<script>").market).toBe("NG");
  });

  it("credits FRELUX with a tagged link that opens outside the frame", () => {
    mount("KE");
    const link = screen.getByRole("link", { name: "FRELUX" });
    const href = new URL(link.getAttribute("href")!);
    expect(href.origin).toBe("https://freluxtools.com");
    expect(href.pathname).toBe("/masonry-calculator");
    expect(href.searchParams.get("utm_source")).toBe("embed");
    expect(href.searchParams.get("market")).toBe("KE");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link.getAttribute("rel")).not.toContain("nofollow");
  });

  it("tells the host page its height so the frame can fit", async () => {
    mount("NG");
    expect(post.postMessage).toHaveBeenCalledWith(
      { type: EMBED_HEIGHT_MESSAGE, height: expect.any(Number) },
      "*",
    );
  });
});

describe("validateInput", () => {
  it("reads a comma decimal and defaults waste to 5%", () => {
    const { errors, values } = validateInput({ length: "12,5", height: "3", doors: "", windows: "", waste: "" });
    expect(errors).toEqual([]);
    expect(values).toMatchObject({ length: 12.5, height: 3, doors: 0, windows: 0, wastePercent: 5 });
  });

  it("caps the waste allowance", () => {
    const { errors } = validateInput({ length: "10", height: "3", waste: "80" });
    expect(errors).toEqual([{ field: "waste", message: "The waste allowance must be between 0 and 30." }]);
  });
});
