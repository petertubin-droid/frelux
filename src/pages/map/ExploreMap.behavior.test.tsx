import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockSearchPlaces = vi.fn();

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/map/GlobeMap", () => ({
  GlobeMap: ({ points }: { points?: unknown[] }) => (
    <div data-testid="globe-map">{points?.length ?? 0}</div>
  ),
}));
vi.mock("@/lib/map/data", () => ({
  loadMapLayer: vi.fn().mockResolvedValue([
    {
      id: "p1",
      title: "Lagos Roofer",
      lat: 6.5244,
      lon: 3.3792,
      subtitle: "Roofing",
      href: "/pro-connect/lagos-roofer",
    },
  ]),
  MAP_LAYER_META: {
    pros: { label: "Professionals", empty: "No professionals found." },
    projects: { label: "Projects", empty: "No projects found." },
    materials: { label: "Materials", empty: "No materials found." },
  },
}));
vi.mock("@/lib/map/geocode", () => ({
  searchPlaces: (...a: unknown[]) => mockSearchPlaces(...a),
}));

describe("ExploreMap page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchPlaces.mockResolvedValue([]);
  });

  async function renderMap(initialEntries = ["/map"]) {
    const ExploreMap = (await import("@/pages/map/ExploreMap")).default;
    return render(
      <MemoryRouter initialEntries={initialEntries}>
        <ExploreMap />
      </MemoryRouter>,
    );
  }

  it("renders map layer tabs and switches active layer", async () => {
    await renderMap();
    const projectsTab = screen.getByRole("tab", { name: /Projects/i });
    fireEvent.click(projectsTab);
    expect(projectsTab).toHaveAttribute("aria-selected", "true");
  });

  it("handles place search failures gracefully without hanging (regression)", async () => {
    mockSearchPlaces.mockRejectedValue(new Error("geocoder down"));
    await renderMap();
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "Abuja" } });
    await waitFor(
      () => {
        expect(mockSearchPlaces).toHaveBeenCalled();
      },
      { timeout: 1500 },
    );
    expect(screen.getByTestId("globe-map")).toBeInTheDocument();
  });
});
