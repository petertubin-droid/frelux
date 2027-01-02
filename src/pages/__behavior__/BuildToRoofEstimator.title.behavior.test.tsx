/**
 * Behaviour: the Build-to-Roof tab and the title a screen reader announces
 * name this page even while the premium gate shows its "coming soon" card.
 *
 * Before 2027-01-02 only the gated calculator set a title, so with the gate
 * closed the page kept the home page's title after loading.
 */
import { describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BuildToRoofEstimator from "@/pages/BuildToRoofEstimator";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({
    user: null,
    isAdmin: false,
    isPaid: false,
    loading: false,
  })),
}));
// The gate as visitors see it today: the card, never the calculator.
vi.mock("@/components/subscription/SubscriptionGate", () => ({
  SubscriptionGate: () => <h1>Build-to-Roof Estimator</h1>,
}));

describe("Build-to-Roof page title", () => {
  it("replaces the home title with this page's title while gated", async () => {
    document.title = "FRELUX: Building Cost in Nigeria & 116+ Free Calculators";
    window.history.pushState({}, "", "/build-to-roof-estimator/");
    render(
      <MemoryRouter initialEntries={["/build-to-roof-estimator"]}>
        <BuildToRoofEstimator />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(document.title).toMatch(
        /^House Construction Cost Calculator: Foundation to Roof/,
      ),
    );
    window.history.pushState({}, "", "/");
  });
});
