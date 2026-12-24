import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Preliminaries from "@/pages/Preliminaries";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

/**
 * Defaults are 25,000,000 of works over 24 weeks, 2 staff at 180,000 a week,
 * 45,000 a week facilities, 0.5% insurance, 250,000 handover:
 *   time-related 9,720,000, percentage 125,000, fixed 250,000,
 *   total 10,095,000 = 40.38% of the works.
 */

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <Preliminaries />
    </MemoryRouter>,
  );
}

describe("preliminaries page", () => {
  it("shows the hand figures, grouped", () => {
    renderPage();
    // Some figures appear twice: once as a group total and once as the line
    // item that produced it, which is the point of the build-up.
    expect(screen.getAllByText(/9,720,000/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/125,000/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/250,000/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/10,095,000/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("40.38")).toBeInTheDocument();
  });

  it("itemises the build-up rather than printing one lump", () => {
    renderPage();
    for (const label of [
      "Site staff",
      "Site facilities",
      "Insurance",
      "Cleaning and handover",
    ]) {
      expect(screen.getAllByText(label).length).toBeGreaterThanOrEqual(1);
    }
  });
});
