/**
 * Diaspora Budget Tracker, "Cross-Border Inflation & FX Forecaster" tab. A
 * sponsor abroad types a budget, today's street and bank rates, and each
 * phase's allocation (sponsor currency) and on-site spend (local currency).
 * Worked by hand from the opening figures:
 *
 *   budget 25,000 USD, parallel 1,620 NGN, official 1,480 NGN
 *   spread (1,620 − 1,480) / 1,480 = 9.46% → +9.5%
 *   28% a year over 8 months: 1.28^(8/12) = 1.1789 → 1.179 → 29,475 USD, +18%
 *   completed: 6,000 + 8,000 allocated, 9.72M + 12.96M spent
 *     22.68M / 1,620 = 14,000 USD against 14,000 → 0%, on track
 *   superstructure (in progress) spends 5M: 27.68M / 1,620 = 17,086.42 USD
 *     against 6,000 + 8,000 + 6,000 = 20,000 started → −14.6%
 *     (the old page set it against the completed 14,000 alone: +22.0%)
 *     its own line: 5M / 1,620 = 3,086 USD, (3,086.42 − 6,000) / 6,000 = −49%
 */
import { describe, it, expect, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DiasporaBudgetTracker from "../DiasporaBudgetTracker";

// The page now carries an in-content AdSlot (ADS-6); ads are not under test here.
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

vi.mock("@/components/tools/ToolShell", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/diaspora/BuildExpenseTrackerComponent", () => ({
  default: () => <div>expense tracker</div>,
}));

function open() {
  render(
    <MemoryRouter>
      <DiasporaBudgetTracker />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: /Cross-Border Inflation/i }),
  );
}
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const health = () => screen.getByTestId("budget-health").textContent;

describe("Diaspora Budget Tracker: FX forecaster", () => {
  it("opens with the spread, the inflation target and the completed phases on track", () => {
    open();
    expect(screen.getByText("+9.5% Parallel Spread")).toBeInTheDocument();
    expect(screen.getByTestId("inflation-target")).toHaveTextContent(
      "29,475 USD",
    );
    expect(screen.getByText("+18% buffer over 8mo")).toBeInTheDocument();
    expect(health()).toMatch(/On-Track/);
    expect(health()).toMatch(/0%/);
    expect(
      screen.getByText(/Spent 14,000 USD against 14,000 USD allocated/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("sets an in-progress phase's spend against its own allocation too", () => {
    open();
    type("Phase 3 on-site spend (NGN)", "5000000");
    expect(health()).toMatch(/-14\.6%/);
    expect(health()).toMatch(/On-Track/);
    expect(
      screen.getByText(/Spent 17,086\.42 USD against 20,000 USD allocated/),
    ).toBeInTheDocument();
    expect(screen.getByTestId("phase-3-equivalent")).toHaveTextContent(
      "3,086 USD(-49%)",
    );
  });

  it("flags a completed phase that overspent, even though the whole budget is not used", () => {
    open();
    // 9.72M → 11.34M on land: 24.3M / 1,620 = 15,000 against 14,000 → +7.1%
    type("Phase 1 on-site spend (NGN)", "11340000");
    expect(health()).toMatch(/High Risk/);
    expect(health()).toMatch(/\+7\.1%/);
  });

  it("names a cleared rate or spend instead of blanking the page or reading 0", () => {
    open();
    type("Parallel FX rate", "");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter the parallel (street) FX rate.",
    );
    expect(screen.getByTestId("inflation-target")).toHaveTextContent("—");
    expect(screen.getByRole("button", { name: /Export Forensic/i })).toBeDisabled();
    type("Parallel FX rate", "1,620");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    type("Phase 2 on-site spend (NGN)", "");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Phase 2 (Foundation & Substructure): enter the on-site spend (0 if nothing is spent yet).",
    );
    expect(health()).toBe("—");
    type("Sponsor budget", "-5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sponsor budget cannot be negative.",
    );
  });

  it("asks for new rates when the currency changes instead of reusing the USD ones", () => {
    open();
    fireEvent.change(screen.getByLabelText("Sponsor currency"), {
      target: { value: "GBP" },
    });
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(
      "The parallel and official FX rates were entered for USD to NGN. Enter today's GBP to NGN rates (or clear the official rate).",
    );
    expect(screen.getByTestId("phase-1-equivalent")).toHaveTextContent("—");
    type("Parallel FX rate", "2025");
    type("Official FX rate", "");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    // 9.72M / 2,025 = 4,800 GBP against 6,000
    expect(screen.getByTestId("phase-1-equivalent")).toHaveTextContent(
      "4,800 GBP(-20%)",
    );
    expect(
      screen.getByText("Enter the official rate to see the spread"),
    ).toBeInTheDocument();
  });

  it("says when phase allocations do not match the sponsor budget", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: /Add Phase/i }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "The phases allocate 27,500 USD, 2,500 USD more than the sponsor budget of 25,000 USD.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove phase 5" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove phase 4" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "The phases allocate 20,000 USD; 5,000 USD of the sponsor budget is not yet given to a phase.",
    );
    expect(
      within(screen.getByTestId("budget-health")).getByText(/On-Track/),
    ).toBeInTheDocument();
  });
});

describe("Diaspora Budget Tracker: Track My Build link", () => {
  it("offers a sponsor abroad the stage-by-stage payment tracker on both views", () => {
    render(
      <MemoryRouter>
        <DiasporaBudgetTracker />
      </MemoryRouter>,
    );
    const check = () => {
      const box = screen.getByTestId("track-my-build-link");
      const link = within(box).getByRole("link", { name: "Track My Build" });
      expect(link.getAttribute("href")).toBe("/track-my-build");
      expect(box.textContent).toMatch(/Paying for a build from abroad\? Record each payment and receipt/);
    };
    check();
    fireEvent.click(screen.getByRole("button", { name: /Cross-Border Inflation/i }));
    check();
  });
});
