import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import AuditTrackNextSteps from "../AuditTrackNextSteps";
import {
  loadBaseline,
  type EstimateBaseline,
} from "@/lib/quote-audit/estimate-baseline";

const baseline: EstimateBaseline = {
  version: 1,
  source: "plan-studio",
  projectName: "My plan",
  marketCode: "GH",
  currencyCode: "GHS",
  createdAt: "2026-12-31T00:00:00.000Z",
  floorAreaM2: 90,
  floors: 1,
  stages: [
    {
      stage: "foundation",
      label: "Foundation",
      materials: 0,
      labour: 0,
      total: 50_000,
    },
  ],
  materials: [],
  labourTotal: 0,
  materialsTotal: 0,
  contingency: 0,
  grandTotal: 50_000,
};

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

const open = (getBaseline: () => EstimateBaseline | null) =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <Routes>
        <Route
          path="/plan-studio"
          element={<AuditTrackNextSteps getBaseline={getBaseline} />}
        />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("next steps after an estimate", () => {
  it("carries the estimate into the Quote Checker", () => {
    open(() => baseline);
    expect(
      screen.getByRole("region", { name: "Protect your money" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /Check a contractor's quote/ }),
    );
    expect(screen.getByTestId("where")).toHaveTextContent(
      "/quote-check?from=estimate",
    );
    expect(loadBaseline()?.projectName).toBe("My plan");
  });

  it("carries the estimate into Track My Build", () => {
    open(() => baseline);
    fireEvent.click(
      screen.getByRole("button", { name: /Track my build spending/ }),
    );
    expect(screen.getByTestId("where")).toHaveTextContent(
      "/track-my-build?from=estimate",
    );
    expect(loadBaseline()?.grandTotal).toBe(50_000);
  });

  it("builds the estimate when pressed, so the latest figures go across", () => {
    let total = 50_000;
    open(() => ({ ...baseline, grandTotal: total }));
    total = 75_000;
    fireEvent.click(screen.getByRole("button", { name: /Track my build/ }));
    expect(loadBaseline()?.grandTotal).toBe(75_000);
  });

  it("still opens the tool, without a hand-off, when there is no priced estimate", () => {
    open(() => null);
    fireEvent.click(
      screen.getByRole("button", { name: /Check a contractor's quote/ }),
    );
    expect(screen.getByTestId("where")).toHaveTextContent(/^\/quote-check$/);
    expect(loadBaseline()).toBeNull();
  });
});
