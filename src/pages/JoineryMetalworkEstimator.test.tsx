import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import JoineryMetalworkEstimator from "./JoineryMetalworkEstimator";

vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: () => undefined,
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false, isPaid: false })),
}));
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({
      marketCode: "NG",
      market: { currencyCode: "NGN" },
    }),
  };
});

const typeInto = (label: RegExp, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <JoineryMetalworkEstimator />
    </MemoryRouter>,
  );

describe("JoineryMetalworkEstimator page", () => {
  it("asks for a measurement before it reports anything", () => {
    renderPage();
    expect(
      screen.getByText(/Enter a run, an opening or a count to begin/i),
    ).toBeInTheDocument();
  });

  it("counts a kitchen run in feet at the trade module", () => {
    renderPage();
    // 12 ft is 3.6576 m, which is seven 600 mm modules.
    typeInto(/^Base run/i, "12");
    typeInto(/^Wall units/i, "3");
    fireEvent.click(
      screen.getByRole("button", { name: /Calculate quantities/i }),
    );
    expect(screen.getByText("Base cabinets")).toBeInTheDocument();
    expect(screen.getByText(/^7 units/)).toBeInTheDocument();
    expect(screen.getByText(/^3 units/)).toBeInTheDocument();
    expect(screen.getByText("Priced total")).toBeInTheDocument();
    expect(screen.getByText("No rates entered")).toBeInTheDocument();
  });

  it("prices only the lines with a rate and says how many carry one", () => {
    renderPage();
    typeInto(/^Base run/i, "12");
    typeInto(/^Per base cabinet/i, "45000");
    fireEvent.click(
      screen.getByRole("button", { name: /Calculate quantities/i }),
    );
    // Seven cabinets at 45,000, shown on the line and in the total.
    expect(screen.getAllByText(/315,000/).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/1 of \d+ lines carry a rate/i),
    ).toBeInTheDocument();
  });

  it("counts burglary openings and windows from their sizes", () => {
    renderPage();
    typeInto(/^Opening width/i, "4");
    typeInto(/^Opening height/i, "4");
    typeInto(/^How many openings/i, "2");
    typeInto(/^Width \(/i, "5");
    fireEvent.change(screen.getAllByLabelText(/^Height \(/i)[1], {
      target: { value: "4" },
    });
    typeInto(/^How many windows/i, "3");
    fireEvent.click(
      screen.getByRole("button", { name: /Calculate quantities/i }),
    );
    expect(screen.getByText("Burglary proof")).toBeInTheDocument();
    expect(screen.getByText("Aluminium windows")).toBeInTheDocument();
    // 4 ft x 4 ft on two openings is 2.97 m2 of burglary proof.
    expect(screen.getByText(/2\.97 m²/)).toBeInTheDocument();
    expect(screen.getByText(/31\.97 sq ft/)).toBeInTheDocument();
  });

  it("resets the form", () => {
    renderPage();
    typeInto(/^Base run/i, "10");
    fireEvent.click(screen.getByRole("button", { name: /Start over/i }));
    expect(
      screen.getByText(/Enter a run, an opening or a count to begin/i),
    ).toBeInTheDocument();
  });
  it("calculates imperial rates correctly when in feet mode", () => {
    renderPage();
    // 10 ft of worktop @ 50 / ft = 500
    typeInto(/^Worktop run/i, "10");
    typeInto(/Per ft of worktop/i, "50");
    fireEvent.click(
      screen.getByRole("button", { name: /Calculate quantities/i }),
    );
    expect(screen.getByText("Worktop")).toBeInTheDocument();
    expect(screen.getAllByText(/500/).length).toBeGreaterThan(0);
  });
});

describe("JoineryMetalworkEstimator fabrication plan", () => {
  it("cuts the railing steel and checks height against the local limit", () => {
    renderPage();
    const runs = screen.getAllByLabelText(/^Run/i);
    const heights = screen.getAllByLabelText(/^Height/i);
    fireEvent.change(runs[1], { target: { value: "12" } });
    fireEvent.change(heights[1], { target: { value: "3" } });
    typeInto(/Minimum guard height/i, "1.1");
    fireEvent.click(
      screen.getByRole("button", { name: /Calculate quantities/i }),
    );
    expect(screen.getByText("Fabrication plan")).toBeInTheDocument();
    expect(screen.getByText(/Steel cut from 6 m lengths/)).toBeInTheDocument();
    // 3 ft is 0.914 m, under the 1.1 m entered.
    expect(screen.getAllByLabelText("Fail").length).toBeGreaterThanOrEqual(1);
  });

  it("reports board sheets and hinges for a kitchen", () => {
    renderPage();
    typeInto(/^Base run/i, "12");
    fireEvent.click(
      screen.getByRole("button", { name: /Calculate quantities/i }),
    );
    expect(screen.getByTestId("board-plan")).toHaveTextContent(/14 hinges/);
  });
});
