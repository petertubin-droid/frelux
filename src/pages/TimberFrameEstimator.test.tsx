import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TimberFrameEstimator from "./TimberFrameEstimator";

vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: () => undefined,
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false, isPaid: false })),
}));
// The shell reads several helpers from these modules, so only the two hooks
// this test needs are replaced and the rest of each module stays real.
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({
      marketCode: "NG",
      currencyCode: "NGN",
      currencySymbol: "₦",
    }),
  };
});
vi.mock("@/lib/pricing/price-book-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/pricing/price-book-context")>();
  return {
    ...actual,
    usePriceBook: () => ({
      resolve: () => ({ rates: { "timber-per-m": 1550 }, skipped: [] }),
    }),
  };
});

const typeInto = (label: RegExp, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

describe("TimberFrameEstimator page", () => {
  it("asks for a wall before it reports anything", () => {
    render(
      <MemoryRouter>
        <TimberFrameEstimator />
      </MemoryRouter>,
    );
    expect(
      screen.getByText(/Enter a wall length and height/i),
    ).toBeInTheDocument();
  });

  it("counts a wall run in feet and prices it from the market rate", () => {
    render(
      <MemoryRouter>
        <TimberFrameEstimator />
      </MemoryRouter>,
    );
    // 32.8 ft is 10 m, 7.87 ft is 2.4 m: the same wall the engine tests use.
    typeInto(/^Length \(feet\)$/i, "32.8");
    typeInto(/^Height \(feet\)$/i, "7.87");

    // The heading, not the breadcrumb, is the one inside a heading role.
    expect(
      screen.getByRole("heading", { name: "Takeoff" }),
    ).toBeInTheDocument();
    // 10 m at 400 mm centres gives 26 studs, which is the engine's own figure.
    expect(screen.getByText("26")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Prices" })).toBeInTheDocument();
    expect(screen.getByText("Total")).toBeInTheDocument();
    // Dual unit display in feet mode:
    expect(screen.getAllByText(/sq ft/i).length).toBeGreaterThan(0);
  });

  it("flags a wall whose height to depth ratio needs an engineer", () => {
    render(
      <MemoryRouter>
        <TimberFrameEstimator />
      </MemoryRouter>,
    );
    typeInto(/^Length \(feet\)$/i, "16");
    typeInto(/^Height \(feet\)$/i, "13");
    expect(screen.getByText(/Needs an engineer/i)).toBeInTheDocument();
  });

  it("resets the wall runs", () => {
    render(
      <MemoryRouter>
        <TimberFrameEstimator />
      </MemoryRouter>,
    );
    typeInto(/^Length \(feet\)$/i, "20");
    typeInto(/^Height \(feet\)$/i, "8");
    fireEvent.click(screen.getByRole("button", { name: /Start over/i }));
    expect(
      screen.getByText(/Enter a wall length and height/i),
    ).toBeInTheDocument();
  });
});

describe("timber frame openings", () => {
  it("lets a wall carry more than one opening size", async () => {
    // The page used to offer one width/height pair per run, so a door and a
    // window of different sizes could not be described without duplicating the
    // wall and mis-counting its studs and plates.
    const { default: Page } = await import("@/pages/TimberFrameEstimator");
    render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Openings in this wall/i)).toBeTruthy();
    expect(
      await screen.findByText(/single-opening shortcut and are ignored/i),
    ).toBeTruthy();
  });
});
