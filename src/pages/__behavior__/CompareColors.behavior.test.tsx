/**
 * Compare Colors (/colors/compare): search, add up to four colours, compare.
 * Fixture colours and their temperature (hue, saturation):
 *   Terracotta #C0603A  17°, 53%  → Warm
 *   Sage       #8FA88A 110°, 14%  → Cool   (old page: "Warm", 60–180° was warm)
 *   Dove grey  #A0A0A0   0°,  0%  → Neutral (old page: "Warm", hue 0)
 *   Navy       #1F3A5F 214°, 51%  → Cool
 *   Plum       #6B2D5C 315°, 41%  → Warm
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CompareColors from "../CompareColors";
import { colourTemperature } from "@/lib/colors";

const colour = (
  id: string,
  name: string,
  hex: string,
  h: number,
  s: number,
  l: number,
  where: { is_interior: boolean; is_exterior: boolean } = { is_interior: true, is_exterior: true },
) => ({
  id,
  name,
  slug: id,
  hex_code: hex,
  rgb_r: 0,
  rgb_g: 0,
  rgb_b: 0,
  hsl_h: h,
  hsl_s: s,
  hsl_l: l,
  ...where,
  recommended_usage: ["Living room"],
  finish_compatibility: ["Matt"],
  color_family_id: null,
});
const palette = [
  colour("terracotta", "Terracotta", "#C0603A", 17, 53, 49),
  colour("sage", "Sage", "#8FA88A", 110, 14, 60),
  colour("dove", "Dove grey", "#A0A0A0", 0, 0, 63, { is_interior: false, is_exterior: false }),
  colour("navy", "Navy", "#1F3A5F", 214, 51, 25),
  colour("plum", "Plum", "#6B2D5C", 315, 41, 30),
];

const q = vi.hoisted(() => ({
  fetchPaintColors: vi.fn(),
  fetchColorFamilies: vi.fn(),
  fetchColorCombinations: vi.fn(),
}));
vi.mock("@/lib/queries", () => q);
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn(), useBreadcrumbJsonLd: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  q.fetchColorFamilies.mockResolvedValue({ data: [] });
  q.fetchColorCombinations.mockResolvedValue({ data: [] });
  q.fetchPaintColors.mockImplementation(async ({ query }: { query?: string }) => ({
    data: query ? palette.filter((c) => c.name.toLowerCase().includes(query.toLowerCase())) : palette,
  }));
});

function open() {
  render(
    <MemoryRouter>
      <CompareColors />
    </MemoryRouter>,
  );
}
const searchBox = () => screen.getByLabelText("Search colours to compare");
async function add(name: string) {
  fireEvent.change(searchBox(), { target: { value: name } });
  fireEvent.click(await screen.findByRole("button", { name: `Add ${name}` }));
}
function rowValues(label: string) {
  const cell = screen.getAllByText(label).find((el) => el.tagName === "TD")!;
  return Array.from(cell.parentElement!.querySelectorAll("td"))
    .slice(1)
    .map((td) => td.textContent);
}

describe("Compare Colors", () => {
  it("names warm, cool and neutral colours by hue and saturation", async () => {
    open();
    await add("Terracotta");
    await add("Sage");
    await add("Dove grey");
    expect(rowValues("Temperature")).toEqual(["Warm", "Cool", "Neutral"]);
    expect(rowValues("Lightness")).toEqual(["49%", "60%", "63%"]);
    // each swatch sits over its own column: the swatch row has the same
    // leading label cell as the rows below it
    const swatchRow = screen.getByRole("button", { name: "Remove Terracotta" }).closest("tr")!;
    expect(swatchRow.querySelectorAll("td")).toHaveLength(4);
    expect(swatchRow.querySelectorAll("td")[1]).toHaveTextContent("#C0603A");
    expect(colourTemperature(214, 51)).toBe("Cool");
    expect(colourTemperature(315, 41)).toBe("Warm");
    expect(colourTemperature(70, 60)).toBe("Warm");
    expect(colourTemperature(120, 60)).toBe("Cool");
  });

  it("says a colour's location is not stated instead of calling it exterior", async () => {
    open();
    await add("Dove grey");
    expect(rowValues("Location")).toEqual(["Not stated"]);
    await add("Navy");
    expect(rowValues("Location")).toEqual(["Not stated", "Interior / Exterior"]);
  });

  it("stops at four colours with a reason, and frees a place when one is removed", async () => {
    open();
    for (const n of ["Terracotta", "Sage", "Dove grey", "Navy"]) await add(n);
    expect(screen.getByRole("status")).toHaveTextContent(
      "You are comparing 4 colours, the most at once. Remove one to add another.",
    );
    fireEvent.change(searchBox(), { target: { value: "Plum" } });
    expect(await screen.findByRole("button", { name: "Add Plum" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Remove Sage" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add Plum" }));
    expect(rowValues("Temperature")).toEqual(["Warm", "Neutral", "Cool", "Warm"]);
  });

  it("marks a colour already in the comparison instead of ignoring the click", async () => {
    open();
    await add("Navy");
    fireEvent.change(searchBox(), { target: { value: "Navy" } });
    expect(
      await screen.findByRole("button", { name: "Navy (already added)" }),
    ).toBeDisabled();
  });

  it("does not keep 'Searching…' after the box is cleared", async () => {
    open();
    fireEvent.change(searchBox(), { target: { value: "sa" } });
    expect(screen.getByText(/Searching/)).toBeInTheDocument();
    fireEvent.change(searchBox(), { target: { value: "" } });
    expect(screen.queryByText(/Searching/)).not.toBeInTheDocument();
  });

  it("drops a late answer for an older search", async () => {
    let releaseOld: (v: unknown) => void = () => {};
    q.fetchPaintColors.mockImplementation(({ query }: { query?: string }) => {
      if (query === "a") return new Promise((r) => (releaseOld = r));
      return Promise.resolve({
        data: query ? palette.filter((c) => c.name.toLowerCase().includes(query.toLowerCase())) : palette,
      });
    });
    open();
    fireEvent.change(searchBox(), { target: { value: "a" } });
    await waitFor(() =>
      expect(q.fetchPaintColors).toHaveBeenCalledWith({ query: "a", pageSize: 12 }),
    );
    fireEvent.change(searchBox(), { target: { value: "navy" } });
    expect(await screen.findByRole("button", { name: "Add Navy" })).toBeInTheDocument();
    await act(async () => releaseOld({ data: palette }));
    const results = screen.getAllByRole("button", { name: /^Add / });
    expect(results.map((b) => b.getAttribute("aria-label"))).toEqual(["Add Navy"]);
    expect(within(document.body).queryByText(/Searching/)).not.toBeInTheDocument();
  });
});
