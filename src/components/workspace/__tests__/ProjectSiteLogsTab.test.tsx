import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";
import { ProjectSiteLogsTab } from "../ProjectSiteLogsTab";
import type { DbContractorProject } from "@/types/database";
import type { ShoppingItemWithActual } from "@/lib/project-intelligence";

const mockLogs = [
  {
    id: "log-1",
    project_id: "proj-1",
    workspace_id: null,
    created_by: "user-1",
    log_date: "2026-11-20",
    shift: "day" as const,
    weather_condition: "Clear / Sunny",
    temperature_celsius: 30,
    workers_count: 8,
    work_performed: "Cast first floor slab columns and vibrated concrete.",
    equipment_on_site: "1 Concrete mixer, 2 vibrators",
    safety_incidents: "Zero incidents recorded. Hardhats verified.",
    delays_issues: null,
    attachments: [],
    material_usage: [
      {
        material_name: "Dangote 3X Cement 50kg",
        quantity: 120,
        unit: "bags",
        purpose: "Column casting",
      },
    ],
    status: "approved" as const,
    created_at: "2026-11-20T17:00:00Z",
    updated_at: "2026-11-20T18:00:00Z",
  },
];

vi.mock("@/lib/workspace/workspace-service", () => ({
  fetchProjectSiteLogs: vi
    .fn()
    .mockImplementation(() => Promise.resolve({ data: mockLogs, error: null })),
  createProjectSiteLog: vi.fn(),
  updateProjectSiteLogStatus: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: { id: "user-1" }, loading: false })),
}));

const mockProject: DbContractorProject = {
  id: "proj-1",
  user_id: "user-1",
  name: "Victoria Island Commercial Complex",
  project_type: "commercial",
  status: "active",
  currency: "NGN",
  location: {
    country_code: "NG",
    state: "Lagos",
    city: "Victoria Island",
  },
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
} as unknown as DbContractorProject;

const mockShoppingItems: ShoppingItemWithActual[] = [
  {
    id: "shop-1",
    project_id: "proj-1",
    name: "Dangote 3X Cement 50kg",
    category: "structural",
    unit: "bags",
    quantity: 100, // Estimated 100, consumed 120 -> 20 overrun!
    estimated_price: 10_000,
    actual_price: 10_500,
    total_price: 1_260_000,
    supplier: "Dangote Direct",
    notes: "Grade 42.5R",
    is_purchased: true,
    sort_order: 1,
  },
];

describe("ProjectSiteLogsTab Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders shift logs view and displays logged shift details", async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <ProjectSiteLogsTab
            project={mockProject}
            shoppingItems={mockShoppingItems}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByText(/Daily Jobsite Logs & Material Reconciliation/i),
    ).toBeInTheDocument();
    expect(await screen.findByText(/8 workers/i)).toBeInTheDocument();
    expect(screen.getByText(/Clear \/ Sunny/i)).toBeInTheDocument();

    // Click log date to expand details
    const logDateElem = screen.getByText(/Fri, Nov 20, 2026/i);
    fireEvent.click(logDateElem);

    expect(
      await screen.findByText(/Cast first floor slab columns/i),
    ).toBeInTheDocument();
  });

  it("calculates material overrun and financial impact in reconciliation subview", async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <ProjectSiteLogsTab
            project={mockProject}
            shoppingItems={mockShoppingItems}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    const reconTab = screen.getByText(/Material Consumption vs BOQ/i);
    fireEvent.click(reconTab);

    // Overrun should be detected (120 consumed vs 100 estimated)
    expect(await screen.findByText(/Over Estimate/i)).toBeInTheDocument();
    expect(screen.getByText("+20 bags")).toBeInTheDocument();
    // 120% utilization
    expect(screen.getByText("120.0%")).toBeInTheDocument();
  });

  it("toggles temperature display units between Celsius and Fahrenheit", async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <ProjectSiteLogsTab
            project={mockProject}
            shoppingItems={mockShoppingItems}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/30°C/i)).toBeInTheDocument();

    const fBtn = screen.getByRole("button", { name: "°F" });
    fireEvent.click(fBtn);

    // 30°C is 86°F
    expect(await screen.findByText(/86°F/i)).toBeInTheDocument();
  });
  it("resolves international currency from country code when currency is not explicitly set", async () => {
    // German project without project.currency -> EUR
    const germanProject = {
      ...mockProject,
      currency: "",
      location: { country_code: "DE", state: "Bavaria", city: "Munich" },
    } as unknown as DbContractorProject;

    const { unmount } = render(
      <MemoryRouter>
        <ToastProvider>
          <ProjectSiteLogsTab
            project={germanProject}
            shoppingItems={mockShoppingItems}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    const reconTab = screen.getByText(/Material Consumption vs BOQ/i);
    fireEvent.click(reconTab);

    // Financial impact should render in EUR
    expect(screen.getAllByText(/EUR/i).length).toBeGreaterThan(0);
    unmount();

    // UK project with lowercase country code -> GBP
    const ukProject = {
      ...mockProject,
      currency: "",
      location: { country_code: "gb", state: "England", city: "London" },
    } as unknown as DbContractorProject;

    render(
      <MemoryRouter>
        <ToastProvider>
          <ProjectSiteLogsTab
            project={ukProject}
            shoppingItems={mockShoppingItems}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    const reconTabUk = screen.getByText(/Material Consumption vs BOQ/i);
    fireEvent.click(reconTabUk);

    expect(screen.getAllByText(/GBP/i).length).toBeGreaterThan(0);
  });
});
