import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Scaffolding from "@/pages/Scaffolding";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

/**
 * Defaults are a 48 m perimeter, 6 m high, 2.0 m lifts, 2.4 m bays, 4 boards
 * per bay, ties on a 4 m grid:
 *   288.00 m2 face, 3 lifts, 20 bays, 42 standards, 120 ledgers, 63 transoms,
 *   240 boards,
 *   24 ties.
 */

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <Scaffolding />
    </MemoryRouter>,
  );
}

describe("scaffolding page", () => {
  it("shows the hand figures for a 48 m by 6 m face", () => {
    renderPage();
    expect(screen.getByText("288.00")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("20")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByText("63")).toBeInTheDocument();
    expect(screen.getByText("240")).toBeInTheDocument();
    expect(screen.getByText("24")).toBeInTheDocument();
  });
});
