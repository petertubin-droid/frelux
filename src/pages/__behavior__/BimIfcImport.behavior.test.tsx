/**
 * BIM/IFC Import — behaviour. The real text takeoff (ifc-parser), the real
 * web-ifc model loader (wasm, as in ifc-model-loader.test.ts) and the real
 * model→estimate link run; only the WebGL viewer, analytics, SEO and ads are
 * stubbed.
 *
 * bim-millimetre.ifc (Revit-style: length MILLI METRE, area m², volume m³):
 *   column NetVolume 2.4 m³ → rebar 2.4 × 100 kg/m³ = 240 kg, formwork 8.2 m²
 *   roof GrossArea 20 m² → ⌈20 / 0.45⌉ = 45 sheets, 45 × 8 = 360 screws
 *   RidgeLength 6000 (mm) × 0.001 = 6 m  (the old BoQ said 6,000 m)
 *   roof subtotal per unit: 20 m² · 45 sheets · 360 screws · 6 m
 *   (the old subtotal added them: 20 + 45 + 360 + 6000 = 6,425, no unit)
 * bim-feet.ifc (US-style IfcConversionBasedUnit FOOT / SQUARE FOOT / CUBIC FOOT):
 *   100 ft³ × 0.028316846592 = 2.832 m³ → rebar 283.168 kg
 *   200 ft² × 0.09290304 = 18.581 m² formwork
 *   roof 500 ft² = 46.452 m² → ⌈103.2256⌉ = 104 sheets, 832 screws
 *   ridge 40 ft × 0.3048 = 12.192 m
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/bim/IfcModelViewer", () => ({
  default: ({ selectedGlobalId }: { selectedGlobalId: string | null }) => (
    <div data-testid="ifc-viewer-mock" data-selected={selectedGlobalId ?? ""} />
  ),
}));

import BimIfcImport from "../BimIfcImport";

const MM = readFileSync(
  join(__dirname, "fixtures", "bim-millimetre.ifc"),
  "utf8",
);
const FT = readFileSync(join(__dirname, "fixtures", "bim-feet.ifc"), "utf8");

function ifcFile(name: string, text: string): File {
  return new File([text], name, { type: "application/octet-stream" });
}

function upload(file: File) {
  const input = screen.getByLabelText(/IFC file/i) as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  fireEvent.change(input);
  return input;
}

function renderPage() {
  return render(
    <MemoryRouter>
      <BimIfcImport />
    </MemoryRouter>,
  );
}

function boqRow(label: string): HTMLElement {
  const row = screen
    .getAllByTestId("boq-line")
    .find((r) => r.textContent?.includes(label));
  if (!row) throw new Error(`no BoQ line ${label}`);
  return row;
}

describe("BIM/IFC Import (behaviour, real web-ifc)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("a millimetre model: ridge 6000 mm is 6 m on both the takeoff and the BoQ, subtotals per unit", async () => {
    renderPage();
    upload(ifcFile("villa-mm.ifc", MM));

    await screen.findByTestId("bim-5d-section", {}, { timeout: 10000 });
    // Text takeoff (already SI): RidgeLength 6 m.
    expect(screen.getByText(/RidgeLength:/).parentElement).toHaveTextContent(
      "RidgeLength: 6 m",
    );
    expect(boqRow("Ridge cap - IFCROOF Roof")).toHaveTextContent("6 m");
    expect(boqRow("Ridge cap - IFCROOF Roof")).not.toHaveTextContent("6,000");
    expect(boqRow("Roof covering - IFCROOF Roof")).toHaveTextContent("20 m²");
    expect(boqRow("Roof sheets - IFCROOF Roof")).toHaveTextContent("45 sheets");
    expect(boqRow("Screw package - IFCROOF Roof")).toHaveTextContent(
      "360 screws",
    );
    expect(boqRow("Concrete - IFCCOLUMN Col-A")).toHaveTextContent("2.4 m³");
    expect(boqRow("Rebar - IFCCOLUMN Col-A")).toHaveTextContent("240 kg");
    expect(boqRow("Formwork - IFCCOLUMN Col-A")).toHaveTextContent("8.2 m²");

    expect(screen.getByTestId("boq-subtotal-roof")).toHaveTextContent(
      "20 m² · 45 sheets · 360 screws · 6 m",
    );
    expect(screen.getByTestId("boq-subtotal-concrete")).toHaveTextContent(
      "2.4 m³",
    );
    expect(screen.getByTestId("bim-unit-note")).toHaveTextContent("MILLIMETRE");
  });

  it("a foot model is converted to SI, matching the text takeoff", async () => {
    renderPage();
    upload(ifcFile("house-ft.ifc", FT));

    await screen.findByTestId("bim-5d-section", {}, { timeout: 10000 });
    expect(boqRow("Concrete - IFCCOLUMN Col-B")).toHaveTextContent("2.832 m³");
    expect(boqRow("Rebar - IFCCOLUMN Col-B")).toHaveTextContent("283.168 kg");
    expect(boqRow("Formwork - IFCCOLUMN Col-B")).toHaveTextContent("18.581 m²");
    expect(boqRow("Roof covering - IFCROOF Roof")).toHaveTextContent(
      "46.452 m²",
    );
    expect(boqRow("Roof sheets - IFCROOF Roof")).toHaveTextContent(
      "104 sheets",
    );
    expect(boqRow("Screw package - IFCROOF Roof")).toHaveTextContent(
      "832 screws",
    );
    expect(boqRow("Ridge cap - IFCROOF Roof")).toHaveTextContent("12.192 m");
    // Text takeoff says the same area (2 decimals).
    expect(screen.getByText(/GrossArea:/).parentElement).toHaveTextContent(
      "46.45 m²",
    );
    expect(screen.getByTestId("bim-unit-note")).toHaveTextContent(
      "FOOT, SQUARE_FOOT, CUBIC_FOOT",
    );
  });

  it("a declared unit FRELUX cannot convert is left out and named, not shown as metres", async () => {
    renderPage();
    // A conversion unit the table does not know and whose own factor is
    // unusable (0): it cannot be converted.
    upload(
      ifcFile(
        "odd.ifc",
        FT.replace("'FOOT'", "'FURLONG'").replace(
          "IFCLENGTHMEASURE(0.3048)",
          "IFCLENGTHMEASURE(0.)",
        ),
      ),
    );

    await screen.findByTestId("bim-5d-section", {}, { timeout: 10000 });
    const alert = await screen.findByText(/cannot be converted to SI/);
    expect(alert).toHaveTextContent("Roof RidgeLength (FURLONG)");
    expect(boqRow("Ridge cap - IFCROOF Roof")).not.toHaveTextContent("40 m");
    // Area and volume units are still known and converted.
    expect(boqRow("Roof covering - IFCROOF Roof")).toHaveTextContent(
      "46.452 m²",
    );
  });

  it("a conversion unit FRELUX has no name for still converts by the file's own factor", async () => {
    renderPage();
    // 1 FURLONG declared as 201.168 m: ridge 40 → 8046.72 m.
    upload(
      ifcFile(
        "furlong.ifc",
        FT.replace("'FOOT'", "'FURLONG'").replace(
          "IFCLENGTHMEASURE(0.3048)",
          "IFCLENGTHMEASURE(201.168)",
        ),
      ),
    );
    await screen.findByTestId("bim-5d-section", {}, { timeout: 10000 });
    expect(boqRow("Ridge cap - IFCROOF Roof")).toHaveTextContent("8,046.72 m");
    expect(
      screen.queryByText(/cannot be converted to SI/),
    ).not.toBeInTheDocument();
  });

  it("a quantity with its own unit overrides the project unit; a wrong-kind unit is left out", async () => {
    renderPage();
    // Ridge in CENTIMETRE on a millimetre project: 600 cm = 6 m.
    // Formwork area pointing at a length unit cannot be an area: left out.
    const text = MM.replace(
      "IFCQUANTITYLENGTH('RidgeLength',$,$,6000.,$)",
      "IFCQUANTITYLENGTH('RidgeLength',$,#60,600.,$)",
    )
      .replace(
        "IFCQUANTITYAREA('GrossSideArea',$,$,8.2,$)",
        "IFCQUANTITYAREA('GrossSideArea',$,#51,8.2,$)",
      )
      .replace(
        "ENDSEC;\nEND-ISO",
        "#60=IFCSIUNIT(*,.LENGTHUNIT.,.CENTI.,.METRE.);\nENDSEC;\nEND-ISO",
      );
    upload(ifcFile("own-units.ifc", text));
    await screen.findByTestId("bim-5d-section", {}, { timeout: 10000 });
    expect(boqRow("Ridge cap - IFCROOF Roof")).toHaveTextContent("6 m");
    expect(boqRow("Ridge cap - IFCROOF Roof")).not.toHaveTextContent("600");
    expect(screen.queryByText(/Formwork - IFCCOLUMN/)).not.toBeInTheDocument();
    expect(
      await screen.findByText(/cannot be converted to SI/),
    ).toHaveTextContent("Col-A GrossSideArea (MILLIMETRE)");
    // Rebar still comes from the volume, which is in m³.
    expect(boqRow("Rebar - IFCCOLUMN Col-A")).toHaveTextContent("240 kg");
  });

  it("a file that declares no units shows no BoQ figure as metres and names what it left out", async () => {
    renderPage();
    const text = MM.replace(",$,#50);", ",$,$);");
    upload(ifcFile("no-units.ifc", text));
    await screen.findByTestId("bim-5d-section", {}, { timeout: 10000 });
    expect(screen.queryAllByTestId("boq-line")).toHaveLength(0);
    const alert = await screen.findByText(/cannot be converted to SI/);
    expect(alert).toHaveTextContent("Roof RidgeLength (no unit declared)");
    expect(alert).toHaveTextContent("Col-A NetVolume (no unit declared)");
    expect(screen.getByText(/declares no IfcUnitAssignment/)).toHaveTextContent(
      "leaves them out rather than assume metres",
    );
  });

  it("a BoQ line is a button: activating it selects its model element", async () => {
    renderPage();
    upload(ifcFile("villa-mm.ifc", MM));
    await screen.findByTestId("bim-5d-section", {}, { timeout: 10000 });

    const button = screen.getByRole("button", {
      name: "Rebar - IFCCOLUMN Col-A",
    });
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.getByTestId("ifc-viewer-mock").dataset.selected).toBe(
        "2XAKEYK0zDwQgCf$QnrOia",
      ),
    );
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("bim-selected-element")).toHaveTextContent(
      "IFCCOLUMN: Col-A",
    );
  });

  it("a slow first file cannot overwrite the file picked after it", async () => {
    renderPage();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const slow = ifcFile("villa-mm.ifc", MM);
    const realBuffer = slow.arrayBuffer.bind(slow);
    Object.defineProperty(slow, "arrayBuffer", {
      value: async () => {
        await gate;
        return realBuffer();
      },
    });
    upload(slow);
    upload(ifcFile("house-ft.ifc", FT));

    await screen.findByTestId("bim-5d-section", {}, { timeout: 10000 });
    expect(boqRow("Concrete - IFCCOLUMN Col-B")).toBeInTheDocument();
    release();
    await new Promise((r) => setTimeout(r, 1500));
    expect(screen.getByTitle("house-ft.ifc")).toBeInTheDocument();
    expect(screen.queryByText(/Col-A/)).not.toBeInTheDocument();
  });

  it("a wrong file type is announced, clears the previous model, and the same file can be picked again", async () => {
    renderPage();
    const input = upload(ifcFile("villa-mm.ifc", MM));
    await screen.findByTestId("bim-5d-section", {}, { timeout: 10000 });
    expect(input.value).toBe("");

    upload(ifcFile("drawing.pdf", "PDF"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /only \.ifc and \.ifczip files are supported/i,
    );
    expect(screen.queryByTestId("bim-5d-section")).not.toBeInTheDocument();
    expect(screen.queryByText("Material takeoff")).not.toBeInTheDocument();
  });
});
