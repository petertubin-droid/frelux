import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Excavation from "@/pages/Excavation";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

/**
 * Defaults are a 10 m trench, 0.6 m wide, 1.2 m deep, 0.3 m working space each
 * side, common earth at 25% bulking, 60% backfilled, 8 m3 tippers:
 *   14.40 m3 bank, 18.00 m3 loose, 8.64 m3 backfill, 7.20 m3 disposal, 1 load.
 */

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <Excavation />
    </MemoryRouter>,
  );
}

describe("excavation page", () => {
  it("shows the hand figures for the default trench", () => {
    renderPage();
    expect(screen.getByText("14.40")).toBeInTheDocument();
    expect(screen.getByText("18.00")).toBeInTheDocument();
    expect(screen.getByText("8.64")).toBeInTheDocument();
    expect(screen.getByText("7.20")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("prints the dug width, which is wider than the concrete", () => {
    renderPage();
    expect(screen.getByText(/Dug width 1\.20 m/)).toBeInTheDocument();
  });
});
