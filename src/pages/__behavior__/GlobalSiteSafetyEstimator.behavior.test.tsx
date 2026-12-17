import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));

async function renderPage() {
  const Page = (await import("@/pages/GlobalSiteSafetyEstimator")).default;
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Page />
      </ToastProvider>
    </MemoryRouter>,
  );
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** The figure printed on the result tile with this label. */
const tile = (label: string) =>
  (
    screen.getByText(label, { selector: "p" }).nextElementSibling?.firstChild
      ?.textContent ?? ""
  ).trim();

/**
 * Behavioural tests: a site manager plans PPE, signs and hazard kit. The
 * engine's rules, worked by hand below: signs = ceil(perimeter / spacing);
 * hats and vests = crew + reserve; boots = crew; fall-control workers are
 * capped at the crew; kits = ceil(crew / workers per kit); excavation tape =
 * ceil(perimeter × lines).
 */
describe("Global site safety estimator, visitor behaviour", () => {
  it("counts perimeter signs from the default feet", async () => {
    await renderPage();
    // 400 ft / 50 ft = 8 signs; in metres it is the same ratio.
    expect(tile("Perimeter warning signs")).toBe("8");
    type(/^Site perimeter/, "410");
    // 410 / 50 = 8.2 → 9 signs.
    expect(tile("Perimeter warning signs")).toBe("9");
  });

  it("counts signs in metres once the visitor switches unit", async () => {
    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Metres" }));
    type(/^Site perimeter/, "100");
    type(/^Sign spacing/, "15");
    // 100 / 15 = 6.67 → 7 signs.
    expect(tile("Perimeter warning signs")).toBe("7");
    expect(screen.getByLabelText(/^Site perimeter \(m\)/)).toBeInTheDocument();
  });

  it("sizes PPE for the crew and caps fall controls at the crew", async () => {
    await renderPage();
    type(/^Active crew/, "13");
    type(/^Additional PPE reserve/, "2");
    type(/^Workers requiring fall controls/, "20");
    type(/^Workers per first-aid kit/, "6");
    expect(tile("Hard hats")).toBe("15");
    expect(tile("High-visibility vests")).toBe("15");
    expect(tile("Safety boots")).toBe("13");
    // 20 at height on a crew of 13 is at most 13.
    expect(tile("Fall-control workers")).toBe("13");
    // ceil(13 / 6) = 3 kits.
    expect(tile("First-aid kits")).toBe("3");

    fireEvent.click(screen.getByText("Fall hazard identified"));
    expect(tile("Fall-control workers")).toBe("0");
  });

  it("adds excavation tape, signs and extinguishers only when ticked", async () => {
    await renderPage();
    expect(tile("Excavation barrier tape")).toBe("0");
    expect(tile("Fire extinguishers")).toBe("0");

    fireEvent.click(screen.getByText("Open excavation present"));
    type(/^Excavation perimeter/, "25.5");
    type(/^Barrier lines/, "2");
    type(/^Warning signs/, "3");
    // 25.5 m × 2 lines = 51 m.
    expect(tile("Excavation barrier tape")).toBe("51");
    expect(tile("Excavation warning signs")).toBe("3");

    fireEvent.click(screen.getByText("Hot work planned"));
    type(/^Fire extinguishers set by/, "3");
    expect(tile("Fire extinguishers")).toBe("3");
  });

  it("treats blank and negative entries as nothing to order", async () => {
    await renderPage();
    type(/^Active crew/, "");
    type(/^Additional PPE reserve/, "-4");
    type(/^Site perimeter/, "-100");
    expect(tile("Hard hats")).toBe("0");
    expect(tile("Safety boots")).toBe("0");
    expect(tile("First-aid kits")).toBe("0");
    expect(tile("Fall-control workers")).toBe("0");
    expect(tile("Perimeter warning signs")).toBe("0");
  });

  it("returns to the opening figures on Start over", async () => {
    await renderPage();
    type(/^Site perimeter/, "1000");
    type(/^Sign spacing/, "20");
    type(/^Active crew/, "30");
    expect(tile("Perimeter warning signs")).toBe("50");

    fireEvent.click(screen.getByRole("button", { name: /Start over/i }));
    expect(screen.getByLabelText(/^Site perimeter/)).toHaveValue(400);
    expect(screen.getByLabelText(/^Sign spacing/)).toHaveValue(50);
    expect(tile("Perimeter warning signs")).toBe("8");
    expect(tile("Hard hats")).toBe("12");
  });
});
