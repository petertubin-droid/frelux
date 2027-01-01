import { describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Accessibility audit items 26 and 28: headings step down one level at a time
// (a screen-reader user jumping h1 -> h3 thinks a section is missing), and
// every table header cell has a name.

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({
    user: null,
    session: null,
    loading: false,
    isAdmin: false,
    isPaid: false,
    paidStatus: null,
  })),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

type Loader = () => Promise<{ default: React.ComponentType }>;
const pages: [string, string, Loader][] = [
  ["Verify", "/verify", () => import("@/pages/Verify")],
  ["Escrow", "/escrow", () => import("@/pages/DiasporaEscrow")],
  ["Project Timeline", "/project-timeline", () => import("@/pages/ProjectTimeline")],
  ["Gallery", "/gallery", () => import("@/pages/Gallery")],
  ["Pro Connect", "/pro-connect", () => import("@/pages/pro-connect/ProConnectDirectory")],
  ["EIFS", "/eifs-wall-estimator", () => import("@/pages/EifsWallEstimator")],
  ["Timber Frame", "/timber-frame", () => import("@/pages/TimberFrameEstimator")],
  ["Generator", "/generator", () => import("@/pages/GeneratorEstimator")],
  ["Building Typology Comparison", "/building-typology-comparison", () => import("@/pages/TypologyAssemblyComparison")],
  ["Colours", "/colors", () => import("@/pages/Colors")],
  ["Contractor compliance", "/contractor/compliance", () => import("@/pages/contractor/ComplianceStandards")],
  ["Contractor projects", "/contractor", () => import("@/pages/contractor/ContractorProjects")],
  ["Predictive analytics", "/contractor/predictive", () => import("@/pages/contractor/PredictiveAnalytics")],
  ["MerchantMarketplaceApi", "/developers/merchant-webhooks", () => import("@/pages/MerchantMarketplaceApi")],
  ["DataResidencyCenter", "/compliance/data-residency", () => import("@/pages/compliance/DataResidencyCenter")],
  ["MarketplaceSeedingHub", "/pro-connect/liquidity", () => import("@/pages/marketplace/MarketplaceSeedingHub")],
  ["ElectricalEstimator", "/electrical", () => import("@/pages/ElectricalEstimator")],
  ["WaterproofingEstimator", "/waterproofing", () => import("@/pages/WaterproofingEstimator")],
  ["PlumbingEstimator", "/plumbing", () => import("@/pages/PlumbingEstimator")],
  ["ReinforcementEstimator", "/reinforcement", () => import("@/pages/ReinforcementEstimator")],
  ["DoorsWindowsEstimator", "/doors-windows", () => import("@/pages/DoorsWindowsEstimator")],
  ["FoundationEstimator", "/foundation", () => import("@/pages/FoundationEstimator")],
  ["IcfWallEstimator", "/icf-wall-estimator", () => import("@/pages/IcfWallEstimator")],
];

function headingSkips(root: HTMLElement): string[] {
  const skips: string[] = [];
  let prev = 0;
  for (const h of root.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
    const level = Number(h.tagName[1]);
    if (prev && level > prev + 1)
      skips.push(`h${prev} -> ${h.tagName.toLowerCase()} "${h.textContent?.trim()}"`);
    prev = level;
  }
  return skips;
}

async function renderAt(route: string, load: Loader) {
  const Page = (await load()).default;
  const view = render(
    <MemoryRouter initialEntries={[route]}>
      <Page />
    </MemoryRouter>,
  );
  await waitFor(() => expect(view.container.querySelector("h1")).not.toBeNull(), {
    timeout: 8000,
  });
  await new Promise((r) => setTimeout(r, 500));
  return view;
}

describe("heading order", () => {
  for (const [name, route, load] of pages) {
    it(`${name} never skips a heading level`, async () => {
      const { container } = await renderAt(route, load);
      expect(headingSkips(container)).toEqual([]);
    }, 20000);
  }
});

describe("table headers", () => {
  it("Generator's appliance table names its remove-button column", async () => {
    const { container } = await renderAt("/generator", () => import("@/pages/GeneratorEstimator"));
    const table = container.querySelector('[data-testid="load-list"] table');
    expect(table).not.toBeNull();
    const empty = [...table!.querySelectorAll("th")].filter((th) => !th.textContent?.trim());
    expect(empty).toHaveLength(0);
  }, 20000);

  it("Building Typology Comparison names its corner header cell", async () => {
    const { container } = await renderAt(
      "/building-typology-comparison",
      () => import("@/pages/TypologyAssemblyComparison"),
    );
    const ths = [...container.querySelectorAll("th")];
    expect(ths.length).toBeGreaterThan(0);
    expect(ths.filter((th) => !th.textContent?.trim())).toHaveLength(0);
  }, 20000);
});
