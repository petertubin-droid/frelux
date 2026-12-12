import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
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
];

/**
 * Site figures a page ships blank (siteData fields). The shared checks fill
 * them with example values, the way a visitor would, before comparing.
 */
const SITE_DATA_EXAMPLES: Record<string, Record<string, string>> = {
  [STORMWATER_CONFIG.route]: { ...STORMWATER_EXAMPLE_SITE_DATA },
  [COOLING_LOAD_CONFIG.route]: { ...COOLING_EXAMPLE_SITE_DATA },
};

const filledValues = (c: AnyConfig) => ({
  ...c.defaults,
  scalars: { ...c.defaults.scalars, ...(SITE_DATA_EXAMPLES[c.route] ?? {}) },
});

const resultOf = (c: AnyConfig) =>
  c.compute(filledValues(c) as never, { marketCode: "NG" });

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Types the example site figures into the rendered page. */
export function fillSiteData(c: AnyConfig) {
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

  it("shortens the interval when a fifth lift is added", () => {
    renderPage(LiftTrafficCalculator);
    expect(screen.getByTestId("summary-1")).toHaveTextContent("30.1");
    fireEvent.change(screen.getByLabelText(/Number of lifts/), {
      target: { value: "5" },
    });
    expect(screen.getByTestId("summary-1")).toHaveTextContent("24.1");
  });
});
