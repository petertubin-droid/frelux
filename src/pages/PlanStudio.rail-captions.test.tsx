/**
 * On a phone the palette has no room for names beside the icons and no hover
 * tooltips, so every tile shows a caption under its icon and each space has its
 * own icon: no row of identical "+" or tree buttons a visitor has to guess at.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { QUICK_SPACES } from "@/lib/plans/space-palette";
import { OUTDOOR_SPACE_TYPES } from "@/lib/plans/preset-document";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG", currencyCode: "NGN" },
    marketCode: "NG",
  }),
  useSeoOfferCurrency: () => "NGN",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "NGN",
    projectCurrencySymbol: "₦",
  }),
}));

const setViewport = (width: number, height: number) => {
  Object.defineProperty(window, "innerWidth", {
    value: width,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, "innerHeight", {
    value: height,
    configurable: true,
    writable: true,
  });
};

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const rail = () => document.querySelector("[data-studio-rail]") as HTMLElement;
const tiles = () =>
  Array.from(rail().querySelectorAll<HTMLElement>(".studio-tool"));
const caption = (tile: HTMLElement) =>
  tile.querySelector("[data-tool-caption]")?.textContent?.trim() ?? "";
const iconOf = (tile: HTMLElement) =>
  tile.querySelector("svg")?.getAttribute("class") ?? "";

describe("Plan Studio palette on a phone", () => {
  beforeEach(() => setViewport(390, 844));

  it("shows a caption under every tool", () => {
    renderStudio();
    expect(tiles().length).toBeGreaterThan(15);
    for (const tile of tiles()) expect(caption(tile)).not.toBe("");
  });

  it("names the staircase, blank plan and every space", () => {
    renderStudio();
    const captions = tiles().map(caption);
    expect(captions).toEqual(
      expect.arrayContaining([
        "Room",
        "Stairs",
        "Blank plan",
        "Door",
        "Window",
      ]),
    );
    for (const space of QUICK_SPACES) expect(captions).toContain(space.label);
    expect(captions).toEqual(
      expect.arrayContaining(["Balcony", "Veranda", "Terrace", "Porch"]),
    );
  });

  it("gives every room and outdoor space its own icon", () => {
    renderStudio();
    const spaceTiles = [
      ...rail().querySelectorAll<HTMLElement>("[data-quick-space]"),
    ];
    expect(spaceTiles).toHaveLength(QUICK_SPACES.length);
    const outdoor = rail().querySelector(
      '[aria-label="Add an outdoor space"]',
    )!;
    const outdoorTiles = [...outdoor.querySelectorAll<HTMLElement>("button")];
    expect(outdoorTiles).toHaveLength(OUTDOOR_SPACE_TYPES.length);
    const icons = [...spaceTiles, ...outdoorTiles].map(iconOf);
    expect(new Set(icons).size).toBe(icons.length);
    expect(icons.some((c) => c.includes("lucide-plus"))).toBe(false);
    expect(icons.some((c) => c.includes("tree-pine"))).toBe(false);
  });

  it("shows the group titles so a visitor knows what each row is for", () => {
    renderStudio();
    for (const title of [
      "Rooms & spaces",
      "Doors & windows",
      "Outdoor spaces",
    ]) {
      const group = rail().querySelector(
        `[role="group"][aria-label="${title}"]`,
      )!;
      expect(group.querySelector("p")!.className).not.toContain("sr-only");
    }
  });

  it("keeps the full name as each tool's accessible name", () => {
    renderStudio();
    const stairs = tiles().find((t) => caption(t) === "Stairs")!;
    expect(stairs.textContent).toContain("Add staircase");
  });
});

describe("Plan Studio palette on a desktop", () => {
  it("shows names beside the icons and no captions", () => {
    setViewport(1440, 900);
    renderStudio();
    expect(rail().querySelector("[data-tool-caption]")).toBeNull();
    expect(rail().textContent).toContain("Add staircase");
  });
});
