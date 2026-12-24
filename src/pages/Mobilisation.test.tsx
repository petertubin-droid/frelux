import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Mobilisation from "@/pages/Mobilisation";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

/**
 * Defaults are a 25,000,000 contract, 45 km one way, 6 round trips at 2,500 per
 * km, 2.5% establishment, no floor:
 *   transport 1,350,000, establishment 625,000, total 1,975,000 = 7.90%.
 */

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <Mobilisation />
    </MemoryRouter>,
  );
}

describe("mobilisation page", () => {
  it("shows the hand figures", () => {
    renderPage();
    expect(screen.getByText(/1,350,000/)).toBeInTheDocument();
    expect(screen.getByText(/625,000/)).toBeInTheDocument();
    expect(screen.getByText(/1,975,000/)).toBeInTheDocument();
    expect(screen.getByText("7.90")).toBeInTheDocument();
  });

  it("states that the percentage is the estimator's to set", () => {
    renderPage();
    expect(
      screen.getByText(/middle of the 1 to 3 per cent range/i),
    ).toBeInTheDocument();
  });
});
