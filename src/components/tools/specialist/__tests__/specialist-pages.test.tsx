import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ComponentType } from "react";
import StormwaterSoakaway, {
  STORMWATER_CONFIG,
  STORMWATER_EXAMPLE_SITE_DATA,
} from "@/pages/StormwaterSoakaway";
import SuspendedSlabStairCalculator, {
  SUSPENDED_SLAB_STAIR_CONFIG,
} from "@/pages/SuspendedSlabStairCalculator";
import RoofCoveringCalculator, {
  ROOF_COVERING_CONFIG,
} from "@/pages/RoofCoveringCalculator";
import RoofGeometryEditor3D, {
  ROOF_GEOMETRY_CONFIG,
} from "@/pages/RoofGeometryEditor3D";
import TypologyAssemblyComparison, {
  TYPOLOGY_COMPARISON_CONFIG,
} from "@/pages/TypologyAssemblyComparison";
import AirConditioningLoad, {
  COOLING_EXAMPLE_SITE_DATA,
  COOLING_LOAD_CONFIG,
} from "@/pages/AirConditioningLoad";
import SwimmingPoolCalculator, {
  SWIMMING_POOL_CONFIG,
} from "@/pages/SwimmingPoolCalculator";
import LiftTrafficCalculator, {
  LIFT_TRAFFIC_CONFIG,
} from "@/pages/LiftTrafficCalculator";
import SoilBearingPileCapacity, {
  SOIL_CAPACITY_CONFIG,
} from "@/pages/SoilBearingPileCapacity";
import { guideForPath } from "@/content/calculator-guides/registry";
import { resolveHeaderImage } from "@/config/page-header-images";
import { specialistBoqCsv } from "@/components/tools/specialist/boq-csv";
import { formatNumber } from "@/components/tools/specialist/units";
import { parseSpreadsheetBoq } from "@/lib/boq/spreadsheet-import";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";
import { BUILD_STAGES } from "@/config/tool-stages";
import { TOOL_DOMAINS } from "@/config/engine-domains";
import { NAV_TOOL_GROUPS } from "@/config/tool-index";
import { getToolFaqGroup } from "@/config/tool-faqs";
import { LONG_FORM_ARTICLES } from "@/config/faq-longform";
import type { SpecialistResult } from "@/lib/estimation/specialist/types";

/**
 * End-to-end checks for the specialist tools: each page sits in the site's
 * shared organisation (catalogue category, build stage, construction domain,
 * nav group, FAQ group and long form article), renders inside the shared tool
 * shell with the figures its engine produces, reports bad input instead of a
 * wrong number, and its bill survives the trip into BOQ Studio's importer.
 */

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

type AnyConfig = {
  route: string;
  toolName: string;
  defaults: { scalars: Record<string, string>; rows: unknown };
  groups: { fields: { key: string; label: string }[] }[];
  compute: (v: never, context: { marketCode: string }) => SpecialistResult;
};

export const SPECIALIST_PAGES: [string, ComponentType, AnyConfig][] = [
  ["stormwater", StormwaterSoakaway, STORMWATER_CONFIG as unknown as AnyConfig],
  [
    "suspended slab and stair",
    SuspendedSlabStairCalculator,
    SUSPENDED_SLAB_STAIR_CONFIG as unknown as AnyConfig,
  ],
  [
    "roof covering",
    RoofCoveringCalculator,
    ROOF_COVERING_CONFIG as unknown as AnyConfig,
  ],
  [
    "3D roof geometry",
    RoofGeometryEditor3D,
    ROOF_GEOMETRY_CONFIG as unknown as AnyConfig,
  ],
  [
    "typology comparison",
    TypologyAssemblyComparison,
    TYPOLOGY_COMPARISON_CONFIG as unknown as AnyConfig,
  ],
  [
    "air conditioning load",
    AirConditioningLoad,
    COOLING_LOAD_CONFIG as unknown as AnyConfig,
  ],
  [
    "swimming pool",
    SwimmingPoolCalculator,
    SWIMMING_POOL_CONFIG as unknown as AnyConfig,
  ],
  [
    "lift traffic",
    LiftTrafficCalculator,
    LIFT_TRAFFIC_CONFIG as unknown as AnyConfig,
  ],
  [
    "soil bearing and pile capacity",
    SoilBearingPileCapacity,
    SOIL_CAPACITY_CONFIG as unknown as AnyConfig,
  ],
];

/** Pages built with a guide, a niche header and a drawing from the start. */
const FULL_PAGES = new Set([
  SWIMMING_POOL_CONFIG.route,
  LIFT_TRAFFIC_CONFIG.route,
  SOIL_CAPACITY_CONFIG.route,
]);

/**
 * Site figures a page ships blank (siteData fields). The shared checks fill
 * them with example values, the way a visitor would, before comparing.
 */
const SITE_DATA_EXAMPLES: Record<string, Record<string, string>> = {
  [STORMWATER_CONFIG.route]: { ...STORMWATER_EXAMPLE_SITE_DATA },
  [COOLING_LOAD_CONFIG.route]: { ...COOLING_EXAMPLE_SITE_DATA },
  // Illustrative soil report values, the guide's worked example.
  [SOIL_CAPACITY_CONFIG.route]: {
    fCohesionKPa: "0",
    fPhiDeg: "30",
    fGammaKNm3: "18",
    fFos: "3",
    pWaterTableM: "2",
    pFos: "2.5",
    pBaseNq: "40",
    pMaxBaseKPa: "4000",
  },
};

/**
 * Site figures that belong to repeated rows (the borehole layers), per group,
 * row by row. The soil type goes in first because it decides which of the
 * row's fields appear.
 */
const ROW_SITE_DATA_EXAMPLES: Record<
  string,
  Record<string, Record<string, string>[]>
> = {
  [SOIL_CAPACITY_CONFIG.route]: {
    layers: [
      { type: "clay", thicknessM: "6", unitWeightKNm3: "18", cuKPa: "40", alpha: "0.6" },
      { type: "sand", thicknessM: "12", unitWeightKNm3: "19", phiDeg: "32", beta: "0.35" },
    ],
  },
};

const filledValues = (c: AnyConfig) => {
  const rows = { ...(c.defaults.rows as Record<string, Record<string, string>[]>) };
  for (const [key, examples] of Object.entries(
    ROW_SITE_DATA_EXAMPLES[c.route] ?? {},
  )) {
    rows[key] = examples.map((ex, i) => ({ ...(rows[key]?.[i] ?? {}), ...ex }));
  }
  return {
    ...c.defaults,
    rows,
    scalars: { ...c.defaults.scalars, ...(SITE_DATA_EXAMPLES[c.route] ?? {}) },
  };
};

const resultOf = (c: AnyConfig) =>
  c.compute(filledValues(c) as never, { marketCode: "NG" });

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Types the example site figures into the rendered page. */
export function fillSiteData(c: AnyConfig) {
  for (const [groupKey, examples] of Object.entries(
    ROW_SITE_DATA_EXAMPLES[c.route] ?? {},
  )) {
    const group = (c.groups as { key?: string; fields: { key: string; label: string }[] }[]).find(
      (g) => g.key === groupKey,
    )!;
    examples.forEach((example, i) => {
      const row = screen.getByRole("group", { name: new RegExp(`${i + 1}$`) });
      const ordered = Object.entries(example).sort(([a], [b]) =>
        a === "type" ? -1 : b === "type" ? 1 : 0,
      );
      for (const [key, value] of ordered) {
        const field = group.fields.find((f) => f.key === key)!;
        fireEvent.change(
          within(row).getByLabelText(new RegExp(`^${escapeRe(field.label)}`)),
          { target: { value } },
        );
      }
    });
  }
  for (const [key, value] of Object.entries(
    SITE_DATA_EXAMPLES[c.route] ?? {},
  )) {
    const field = c.groups.flatMap((g) => g.fields).find((f) => f.key === key);
    if (!field) throw new Error(`no field ${key} on ${c.route}`);
    fireEvent.change(screen.getByLabelText(new RegExp(escapeRe(field.label))), {
      target: { value },
    });
  }
}

export function renderPage(Page: ComponentType) {
  return render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
}

describe.each(SPECIALIST_PAGES)("%s page", (_name, Page, config) => {
  const tool = CONSTRUCTION_TOOLS.find((t) => t.to === config.route);

  it("sits in the shared organisation: category, stage, domain, nav, FAQs", () => {
    expect(tool, config.route).toBeDefined();
    expect(tool!.navVisible).toBe(true);
    expect(
      BUILD_STAGES.filter((s) => s.tools.some((t) => t.slug === tool!.slug))
        .length,
    ).toBe(1);
    expect(TOOL_DOMAINS[tool!.slug], `${tool!.slug} domain`).toBeDefined();
    expect(
      NAV_TOOL_GROUPS.filter((g) => g.tools.some((t) => t.to === config.route))
        .length,
    ).toBe(1);
    expect(getToolFaqGroup(tool!.slug)?.route).toBe(config.route);
    expect(LONG_FORM_ARTICLES[tool!.slug]).toBeDefined();
    if (FULL_PAGES.has(config.route)) {
      const guide = guideForPath(config.route);
      expect(guide, `${config.route} guide`).not.toBeNull();
      expect(guide!.workedExample.steps.length).toBeGreaterThan(3);
      expect(resolveHeaderImage(config.route)).toMatch(/^\/assets\/headers\//);
    }
  });

  it("renders the default result inside the tool shell", () => {
    renderPage(Page);
    fillSiteData(config);
    const result = resultOf(config);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      tool!.heading ?? tool!.title,
    );
    result.summary.forEach((s, i) => {
      expect(screen.getByTestId(`summary-${i}`)).toHaveTextContent(
        formatNumber(s.value),
      );
    });
    expect(
      screen.getByRole("heading", { name: "Bill of quantities" }),
    ).toBeInTheDocument();
    for (const line of result.lines) {
      expect(screen.getAllByText(line.label).length).toBeGreaterThanOrEqual(1);
    }
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("exports a CSV that BOQ Studio imports line for line", () => {
    const result = resultOf(config);
    const parsed = parseSpreadsheetBoq(
      specialistBoqCsv(config.toolName, result),
      "specialist.csv",
    );
    const expected = result.lines.filter((l) => l.quantity > 0);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.validLines.length).toBe(expected.length);
    parsed.validLines.forEach((line, i) => {
      expect(line.description).toContain(expected[i].label);
      expect(line.quantity).toBeCloseTo(expected[i].quantity, 6);
    });
  });
});

describe("stormwater page", () => {
  const stormConfig = STORMWATER_CONFIG as unknown as AnyConfig;

  it("ships with no borrowed rainfall or soil figures and asks for them", () => {
    renderPage(StormwaterSoakaway);
    expect(screen.getByLabelText(/Design rainfall intensity/)).toHaveValue(
      null,
    );
    expect(screen.getByLabelText(/Infiltration rate/)).toHaveValue(null);
    expect(screen.getByLabelText(/Rainfall depth for that storm/)).toHaveValue(
      null,
    );
    const prompt = screen.getByTestId("awaiting-site-data");
    expect(prompt).toHaveTextContent(/Design rainfall intensity/);
    expect(prompt).toHaveTextContent(/Infiltration rate/);
    expect(prompt).toHaveTextContent(/Rainfall depth for that storm/);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.queryByRole("heading", { name: "Bill of quantities" }),
    ).toBeNull();
  });

  it("stops asking for soakaway figures when the soakaway is off", () => {
    renderPage(StormwaterSoakaway);
    fireEvent.click(screen.getByLabelText(/Discharge to a soakaway/));
    const prompt = screen.getByTestId("awaiting-site-data");
    expect(prompt).toHaveTextContent(/Design rainfall intensity/);
    expect(prompt).not.toHaveTextContent(/Infiltration rate/);
  });

  it("refuses to size a pipe without a local rainfall intensity", () => {
    renderPage(StormwaterSoakaway);
    fillSiteData(stormConfig);
    expect(
      screen.getByRole("heading", { name: "Bill of quantities" }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Design rainfall intensity/), {
      target: { value: "" },
    });
    expect(screen.getByTestId("awaiting-site-data")).toHaveTextContent(
      /rainfall intensity/i,
    );
    expect(
      screen.queryByRole("heading", { name: "Bill of quantities" }),
    ).toBeNull();
  });

  it("picks a bigger bore when the rain gets heavier", () => {
    renderPage(StormwaterSoakaway);
    fillSiteData(stormConfig);
    expect(screen.getByTestId("summary-3")).toHaveTextContent("100");
    fireEvent.change(screen.getByLabelText(/Design rainfall intensity/), {
      target: { value: "200" },
    });
    expect(screen.getByTestId("summary-2")).toHaveTextContent("15");
    expect(screen.getByTestId("summary-3")).toHaveTextContent("150");
  });

  it("drops the soakaway lines when the soakaway is switched off", () => {
    renderPage(StormwaterSoakaway);
    fillSiteData(stormConfig);
    expect(screen.getByText("Soakaway excavation")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Discharge to a soakaway/));
    expect(screen.queryByText("Soakaway excavation")).toBeNull();
    expect(screen.queryByLabelText(/Infiltration rate/)).toBeNull();
  });

  it("downloads the bill as CSV", () => {
    const create = vi.fn(() => "blob:frelux");
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    renderPage(StormwaterSoakaway);
    fillSiteData(stormConfig);
    fireEvent.click(screen.getByRole("button", { name: /CSV for BOQ Studio/ }));
    expect(create).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });
});

describe("air conditioning load page", () => {
  const coolingConfig = COOLING_LOAD_CONFIG as unknown as AnyConfig;

  it("ships with no borrowed outdoor climate and asks for it", () => {
    renderPage(AirConditioningLoad);
    expect(screen.getByLabelText(/Outdoor design temperature/)).toHaveValue(
      null,
    );
    expect(screen.getByLabelText(/Outdoor moisture content/)).toHaveValue(null);
    const prompt = screen.getByTestId("awaiting-site-data");
    expect(prompt).toHaveTextContent(/Outdoor design temperature/);
    expect(prompt).toHaveTextContent(/Outdoor moisture content/);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.queryByRole("heading", { name: "Bill of quantities" }),
    ).toBeNull();
  });

  it("refuses to size without a local design temperature", () => {
    renderPage(AirConditioningLoad);
    fillSiteData(coolingConfig);
    expect(
      screen.getByRole("heading", { name: "Bill of quantities" }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Outdoor design temperature/), {
      target: { value: "" },
    });
    expect(screen.getByTestId("awaiting-site-data")).toHaveTextContent(
      /Outdoor design temperature/,
    );
    expect(
      screen.queryByRole("heading", { name: "Bill of quantities" }),
    ).toBeNull();
  });

  it("needs a bigger unit when the climate is hotter", () => {
    renderPage(AirConditioningLoad);
    fillSiteData(coolingConfig);
    expect(
      screen.getByText("Living room: split unit 24,000 BTU/h"),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Outdoor design temperature/), {
      target: { value: "42" },
    });
    expect(
      screen.getByText("Living room: split unit 30,000 BTU/h"),
    ).toBeInTheDocument();
  });

  it("shows where the heat comes from in each room", () => {
    renderPage(AirConditioningLoad);
    fillSiteData(coolingConfig);
    expect(
      screen.getByText("Where the heat comes from, W"),
    ).toBeInTheDocument();
    expect(screen.getByText("Sun through glass")).toBeInTheDocument();
  });
});

describe("swimming pool page", () => {
  it("needs a turnover time from the pool standard", () => {
    renderPage(SwimmingPoolCalculator);
    fireEvent.change(screen.getByLabelText(/Turnover time/), {
      target: { value: "" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/Turnover time/);
  });

  it("doubles the pump flow when the turnover time halves", () => {
    renderPage(SwimmingPoolCalculator);
    expect(screen.getByTestId("summary-1")).toHaveTextContent("12.5");
    fireEvent.change(screen.getByLabelText(/Turnover time/), {
      target: { value: "3" },
    });
    expect(screen.getByTestId("summary-1")).toHaveTextContent("25");
  });
});

describe("lift traffic page", () => {
  it("needs the arrival rate from the design guide", () => {
    renderPage(LiftTrafficCalculator);
    fireEvent.change(screen.getByLabelText(/Arrival rate/), {
      target: { value: "" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/Arrival rate/);
  });

  it("lengthens the interval when the fifth lift is taken away", () => {
    renderPage(LiftTrafficCalculator);
    expect(screen.getByTestId("summary-1")).toHaveTextContent("24.1");
    fireEvent.change(screen.getByLabelText(/Number of lifts/), {
      target: { value: "4" },
    });
    expect(screen.getByTestId("summary-1")).toHaveTextContent("30.1");
  });

  it("charts every group size against the targets and selects by tapping", () => {
    renderPage(LiftTrafficCalculator);
    expect(screen.getByTestId("lift-chart")).toBeInTheDocument();
    expect(screen.getByTestId("lift-bar-4")).toHaveAttribute("data-pass", "false");
    expect(screen.getByTestId("lift-bar-5")).toHaveAttribute("data-pass", "true");
    expect(screen.getByTestId("lift-bar-5")).toHaveAttribute("data-selected", "true");
    fireEvent.click(screen.getByTestId("lift-bar-6"));
    expect(screen.getByLabelText(/Number of lifts/)).toHaveValue(6);
    expect(screen.getByTestId("summary-1")).toHaveTextContent("20");
    expect(screen.getByTestId("lift-bar-6")).toHaveAttribute("data-selected", "true");
  });

  it("moves the pass line when the interval target is relaxed", () => {
    renderPage(LiftTrafficCalculator);
    fireEvent.change(screen.getByLabelText(/Longest acceptable interval/), {
      target: { value: "31" },
    });
    expect(screen.getByTestId("lift-bar-4")).toHaveAttribute("data-pass", "true");
  });
});

describe("swimming pool drawing", () => {
  it("draws the section from the inputs and flags a steep floor", () => {
    renderPage(SwimmingPoolCalculator);
    const section = screen.getByTestId("pool-section");
    expect(within(section).getByRole("img")).toHaveAccessibleName(
      /10 m pool, 1(\.0)? m deep at the shallow end and 2(\.0)? m/,
    );
    expect(section).toHaveTextContent("75 m³ of water");
    expect(screen.getByTestId("pool-steep")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Deep end water depth/), {
      target: { value: "1.5" },
    });
    expect(within(screen.getByTestId("pool-section")).getByRole("img")).toHaveAccessibleName(/1.5 m at the deep end/);
    expect(screen.queryByTestId("pool-steep")).toBeNull();
  });
});

describe("soil bearing and pile capacity page", () => {
  const soilConfig = SOIL_CAPACITY_CONFIG as unknown as AnyConfig;

  it("ships with no borrowed soil values and asks for each one", () => {
    renderPage(SoilBearingPileCapacity);
    expect(screen.getByLabelText(/Effective friction angle/)).toHaveValue(null);
    expect(screen.getByLabelText(/Footing factor of safety/)).toHaveValue(null);
    const prompt = screen.getByTestId("awaiting-site-data");
    expect(prompt).toHaveTextContent(/Effective friction angle/);
    expect(prompt).toHaveTextContent(/Layer 1: Undrained strength/);
    expect(prompt).toHaveTextContent(/Layer 2: Shaft coefficient/);
    expect(prompt).not.toHaveTextContent(/Layer 1: Shaft coefficient/);
    expect(
      screen.queryByRole("heading", { name: "Bill of quantities" }),
    ).toBeNull();
  });

  it("asks each layer only for the values its soil type uses", () => {
    renderPage(SoilBearingPileCapacity);
    const layer1 = screen.getByRole("group", { name: /1$/ });
    expect(within(layer1).getByLabelText(/^Undrained strength/)).toBeInTheDocument();
    expect(within(layer1).queryByLabelText(/^Friction angle/)).toBeNull();
    fireEvent.change(within(layer1).getByLabelText(/^Soil/), {
      target: { value: "sand" },
    });
    expect(within(layer1).queryByLabelText(/^Undrained strength/)).toBeNull();
    expect(within(layer1).getByLabelText(/^Friction angle/)).toBeInTheDocument();
  });

  it("asks for the sand toe factor only when the log puts the toe in sand", () => {
    renderPage(SoilBearingPileCapacity);
    fillSiteData(soilConfig);
    expect(screen.getByLabelText(/Base bearing factor Nq/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Pile length/), {
      target: { value: "5" },
    });
    expect(screen.queryByLabelText(/Base bearing factor Nq/)).toBeNull();
    expect(
      screen.getByRole("heading", { name: "Bill of quantities" }),
    ).toBeInTheDocument();
  });

  it("works the report example and draws the ground", () => {
    renderPage(SoilBearingPileCapacity);
    fillSiteData(soilConfig);
    expect(screen.getByTestId("summary-1")).toHaveTextContent("389");
    expect(screen.getByTestId("summary-4")).toHaveTextContent("822");
    const profile = screen.getByTestId("soil-profile");
    expect(within(profile).getByTestId("soil-water-table")).toBeInTheDocument();
    expect(within(profile).getAllByTestId(/soil-band-/)).toHaveLength(2);
    expect(profile).toHaveTextContent("389 kPa allowable");
    expect(profile).toHaveTextContent("Pile allowable822 kN");
    expect(profile).toHaveTextContent("base 1131 kN");
  });

  it("drops the pile and its layers when only the footing is checked", () => {
    renderPage(SoilBearingPileCapacity);
    fireEvent.change(screen.getByLabelText(/^Check/), {
      target: { value: "footing" },
    });
    expect(screen.queryByLabelText(/^Pile length/)).toBeNull();
    expect(screen.getByTestId("awaiting-site-data")).not.toHaveTextContent(
      /Layer/,
    );
  });
});
