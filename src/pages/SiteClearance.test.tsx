import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SiteClearance from "@/pages/SiteClearance";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

/**
 * Defaults are 600 m2 of light shrub, 150 mm strip, 8 m3 tippers:
 *   90.00 m3 topsoil, 117.00 m3 loose, 15 loads, 0.5 machine days.
 */

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <SiteClearance />
    </MemoryRouter>,
  );
}

describe("site clearance page", () => {
  it("shows the hand figures for 600 m2 of light shrub", () => {
    renderPage();
    expect(screen.getByText("90.00")).toBeInTheDocument();
    expect(screen.getByText("117.00")).toBeInTheDocument();
    expect(screen.getByText("15")).toBeInTheDocument();
    expect(screen.getByText("0.5")).toBeInTheDocument();
  });

  it("says the topsoil bulks more than subsoil", () => {
    renderPage();
    expect(screen.getByText(/Topsoil bulks 30%/)).toBeInTheDocument();
  });
});
