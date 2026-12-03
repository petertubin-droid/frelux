import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ComponentType } from "react";
import SuspendedSlabStairCalculator from "@/pages/SuspendedSlabStairCalculator";
import RoofCoveringCalculator from "@/pages/RoofCoveringCalculator";
import RoofGeometryEditor3D, {
  parseGeometry,
  parsePitches,
  ROOF_GEOMETRY_CONFIG,
} from "@/pages/RoofGeometryEditor3D";
import TypologyAssemblyComparison from "@/pages/TypologyAssemblyComparison";
import { SpecialistInputError } from "@/lib/estimation/specialist/types";

/**
 * Behaviour of the four pages that used to exist only inside Build-to-Roof.
 * The shared checks (organisation, render, CSV round trip) run in
 * specialist-pages.test.tsx; these cover what each page does differently.
 */

function renderPage(Page: ComponentType) {
  return render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
}

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

describe("suspended slab and stair page", () => {
  it("shows the design checks and the bill", () => {
    renderPage(SuspendedSlabStairCalculator);
    expect(screen.getByText(/Riser height/)).toBeInTheDocument();
    expect(screen.getAllByText(/stock lengths/).length).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("reports a missing floor size instead of a wrong number", () => {
    renderPage(SuspendedSlabStairCalculator);
    fireEvent.change(screen.getByLabelText(/^Floor length/), {
      target: { value: "" },
    });
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Bill of quantities" }),
    ).toBeNull();
  });

  it("offers the market's concrete grades", () => {
    renderPage(SuspendedSlabStairCalculator);
    const grade = screen.getByLabelText(/Concrete grade/) as HTMLSelectElement;
    expect(grade.options.length).toBeGreaterThan(2);
  });
});

describe("roof covering page", () => {
  it("adds hip caps when the roof becomes a hip", () => {
    renderPage(RoofCoveringCalculator);
    expect(screen.queryByText(/Hip accessories/)).toBeNull();
    fireEvent.change(screen.getByLabelText(/Roof type/), {
      target: { value: "hip" },
    });
    expect(screen.getAllByText(/Hip accessories/).length).toBeGreaterThan(0);
  });

  it("hides the pitch for a flat roof", () => {
    renderPage(RoofCoveringCalculator);
    expect(screen.getByLabelText(/Roof pitch/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Roof type/), {
      target: { value: "flat" },
    });
    expect(screen.queryByLabelText(/Roof pitch/)).toBeNull();
  });

  it("switches from cut long-span lengths to tiles by area", () => {
    renderPage(RoofCoveringCalculator);
    expect(
      screen.getAllByText(/Long-span sheet linear metres/).length,
    ).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText(/Roofing material/), {
      target: { value: "stone_coated" },
    });
    expect(screen.queryByText(/Long-span sheet linear metres/)).toBeNull();
    expect(screen.getAllByText(/Stone-coated/).length).toBeGreaterThan(0);
  });
});

describe("3D roof geometry page", () => {
  it("renders the model planes and the tracing canvas", () => {
    renderPage(RoofGeometryEditor3D);
    expect(screen.getAllByText(/Hip trapezoid plane 1/).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/Canvas width represents/)).toBeInTheDocument();
  });

  it("measures a traced section at its own pitch", () => {
    const geometry = JSON.stringify({
      activeSectionId: "s1",
      confirmed: true,
      sections: [
        {
          id: "s1",
          name: "Porch",
          confirmed: true,
          source: "manual",
          vertices: [
            { id: "a", x: 0, y: 0 },
            { id: "b", x: 200, y: 0 },
            { id: "c", x: 200, y: 100 },
            { id: "d", x: 0, y: 100 },
          ],
        },
      ],
    });
    const r = ROOF_GEOMETRY_CONFIG.compute(
      {
        scalars: {
          ...ROOF_GEOMETRY_CONFIG.defaults.scalars,
          geometry,
          pitches: JSON.stringify({ s1: 30 }),
        },
        rows: {},
      },
      { marketCode: "NG" },
    );
    expect(r.traced[0].planAreaM2).toBeCloseTo(50, 2);
    expect(r.traced[0].slopedAreaM2).toBeCloseTo(57.74, 1);
  });

  it("keeps the default tracing stable between renders", () => {
    const a = ROOF_GEOMETRY_CONFIG.defaults.scalars.geometry;
    expect(parseGeometry(a).sections[0].id).toBe(
      parseGeometry(ROOF_GEOMETRY_CONFIG.defaults.scalars.geometry).sections[0].id,
    );
  });

  it("rejects an unreadable tracing and ignores bad pitches", () => {
    expect(() => parseGeometry("{not json")).toThrow(SpecialistInputError);
    expect(parsePitches('{"s1": "x", "s2": 20}')).toEqual({ s2: 20 });
    expect(parsePitches("{bad")).toEqual({});
  });
});

describe("typology comparison page", () => {
  it("compares all four systems side by side", () => {
    renderPage(TypologyAssemblyComparison);
    const table = screen.getAllByRole("table")[0];
    for (const name of [
      "RC frame + block infill",
      "Light timber frame",
      "Light-gauge steel frame",
      "Insulated cavity wall",
    ])
      expect(within(table).getAllByText(name).length).toBeGreaterThan(0);
  });

  it("drops a system when it is unticked", () => {
    renderPage(TypologyAssemblyComparison);
    expect(screen.getAllByText(/Outer Leaf Facing Bricks/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByLabelText("Insulated cavity wall"));
    expect(screen.queryByText(/Outer Leaf Facing Bricks/)).toBeNull();
  });

  it("asks for at least one system", () => {
    renderPage(TypologyAssemblyComparison);
    for (const name of [
      "RC frame + block infill",
      "Light timber frame",
      "Light-gauge steel frame",
      "Insulated cavity wall",
    ])
      fireEvent.click(screen.getByLabelText(name));
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});
