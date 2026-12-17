/**
 * Behavioural tests for the joinery and metalwork estimator: a fabricator
 * enters a run, an opening or a count, presses Calculate quantities and reads
 * what to make.
 *
 * Hand-worked, on the trade modules the page states:
 *   base cabinets = base run / 600 mm, rounded up; 3.6 / 0.6 = 6
 *   worktop and plinth default to the base run (3.6 m), end panels = 2
 *   railing posts = ceil(run / 1.8 m) + 1; ceil(3.6 / 1.8) + 1 = 3
 *   infill bars = floor(run / 0.11 m); floor(3.6 / 0.11) = 32
 *   infill bar length = bars x height = 32 x 1.1 = 35.2 m
 * A line is priced only when a rate is entered, so an unpriced take-off says so
 * instead of inventing a total.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ads/CampaignSlot", () => ({
  CalculatorAdBanner: () => null,
}));
vi.mock("@/lib/seo", () => ({
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
  useFaqJsonLd: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn(async () => null),
  getActivityStreak: vi.fn(async () => null),
  recordActivity: vi.fn(async () => true),
  REWARD_EVENTS: {},
}));

async function renderPage() {
  const { default: JoineryMetalworkEstimator } = await import(
    "@/pages/JoineryMetalworkEstimator"
  );
  const view = render(
    <MemoryRouter>
      <JoineryMetalworkEstimator />
    </MemoryRouter>,
  );
  // The page opens in the visitor's own unit; these cases are worked in metres.
  fireEvent.click(screen.getByRole("button", { name: /^metres$/i }));
  return view;
}

/** A titled block of the form, so "Run" is the railing's run and not another. */
function block(title: RegExp) {
  const heading = screen.getByRole("heading", { name: title });
  const box = heading.closest("div");
  if (!box) throw new Error("no block");
  return within(box as HTMLElement);
}

function results() {
  const heading = screen.getByRole("heading", { name: /fabricator quantities/i });
  const section = heading.closest("section");
  if (!section) throw new Error("no results");
  return (section.textContent ?? "").replace(/\s+/g, " ");
}

function calculate() {
  fireEvent.click(
    screen.getByRole("button", { name: /calculate quantities/i }),
  );
}

describe("JoineryMetalworkEstimator behaviour", () => {
  it("counts a kitchen at the 600 mm module the trade uses", async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText(/base run/i), {
      target: { value: "3.6" },
    });
    fireEvent.change(screen.getByLabelText(/wall units/i), {
      target: { value: "4" },
    });
    calculate();

    const text = results();
    // 3.6 m / 0.6 m = 6 base cabinets, and the wall units counted as entered.
    expect(text).toMatch(/Base cabinets\s*6 units/);
    expect(text).toMatch(/Wall units\s*4 units/);
    // Worktop and plinth follow the base run; one end panel each end.
    expect(text).toMatch(/Worktop\s*3\.6 m/);
    expect(text).toMatch(/Plinth\s*3\.6 m/);
    expect(text).toMatch(/End panels\s*2 units/);
  });

  it("counts balustrade posts at 1.8 m and infill bars at 110 mm", async () => {
    await renderPage();
    const railing = block(/balustrade or railing/i);
    fireEvent.change(railing.getByLabelText(/^run/i), {
      target: { value: "3.6" },
    });
    fireEvent.change(railing.getByLabelText(/^height/i), {
      target: { value: "1.1" },
    });
    calculate();

    const text = results();
    expect(text).toMatch(/Railing posts\s*3 units/);
    expect(text).toMatch(/Infill bars\s*32 units/);
    // 32 bars x 1.1 m each.
    expect(text).toMatch(/Infill bar length\s*35\.2 m/);
    expect(text).toMatch(/Top rail\s*3\.6 m/);
  });

  it("withholds a total instead of inventing one when no rate is entered", async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText(/base run/i), {
      target: { value: "3.6" },
    });
    calculate();

    const text = results();
    expect(text).toMatch(/No rates entered/);
    expect(text).toMatch(/carry a rate/);
    expect(text).not.toMatch(/Priced total\s*[₦$£€]/);
  });

  it("refuses a negative measurement rather than quoting it", async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText(/base run/i), {
      target: { value: "-3" },
    });
    calculate();

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(results()).not.toMatch(/Base cabinets/);
  });

  it("asks for a measurement before showing a take-off", async () => {
    await renderPage();
    expect(results()).toMatch(/Enter a run, an opening or a count/);
  });
});
