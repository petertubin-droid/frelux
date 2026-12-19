/**
 * Behavioural tests for the window blind estimator: a visitor lists their
 * openings, reads the job price, and changes the list to see it follow.
 * Live page, no Calculate button.
 *
 * Nigeria's verified book (src/config/window-blinds.ts), worked by hand. Feet
 * become metres and are rounded UP to the next centimetre, then 10% waste is
 * added for roller and day-and-night fabric:
 *
 *   Living room, day and night, 4 × 4 ft:
 *     4 ft = 1.2192 m → 1.22 m; 1.22 × 1.22 = 1.4884 m² × 1.1 = 1.63724 m²
 *     1.63724 × ₦13,500 = ₦22,102.74 (above the ₦15,500 minimum)
 *   Bedroom, roller, 3 × 4 ft:
 *     0.9144 → 0.92 m; 0.92 × 1.22 = 1.1224 m² × 1.1 = 1.23464 m²
 *     1.23464 × ₦12,500 = ₦15,433 → lifted to the ₦16,000 minimum
 *   Blinds ₦38,102.74; fitting 2 × ₦5,000 = ₦10,000; total ₦48,102.74.
 *   Charged area 1.63724 + 1.23464 = 2.87 m².
 *   The page shows money to the whole unit, so ₦38,102.74 reads ₦38,103.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

// Capture what the page hands to Share, so the shared quote can be read.
const shared = vi.hoisted(() => ({ last: null as any }));
vi.mock("@/components/ShareEstimateButton", () => ({
  ShareEstimateButton: (props: any) => {
    shared.last = props.estimate;
    return null;
  },
}));

import WindowBlindsEstimator from "@/pages/WindowBlindsEstimator";

const renderPage = () =>
  render(
    <MemoryRouter>
      <WindowBlindsEstimator />
    </MemoryRouter>,
  );

/** The figure beside a label in the Job estimate list. */
function figure(label: string): string {
  const dt = screen
    .getAllByText(label, { selector: "dt" })
    .find((el) => el.closest("dl"));
  return (dt?.nextElementSibling?.textContent ?? "").replace(/\s+/g, " ").trim();
}

const digits = (s: string) => s.replace(/[^\d.]/g, "");

function rowFields(index: number) {
  const row = screen.getAllByLabelText("Opening name")[index].closest(
    "div.rounded-xl, div[class*='rounded']",
  ) as HTMLElement;
  return {
    width: within(row).getByText(/^Width/).parentElement!.querySelector("input")!,
    drop: within(row).getByText(/^Drop/).parentElement!.querySelector("input")!,
    count: within(row).getByLabelText("How many"),
    motorised: within(row).getByLabelText("Motorised"),
    cassette: within(row).getByLabelText("Cassette"),
  };
}

beforeEach(() => {
  shared.last = null;
});

describe("WindowBlindsEstimator behaviour", () => {
  it("prices the opening two windows from the Nigerian book, minimum included", () => {
    renderPage();
    expect(figure("Charged area")).toBe("2.87 m2");
    expect(digits(figure("Blinds"))).toBe("38103");
    expect(digits(figure("Fitting"))).toBe("10000");
    expect(digits(figure("Total before tax"))).toBe("48103");
    expect(
      screen.getByText(/minimum per window applied on 1 of 2 rows/i),
    ).toBeTruthy();
  });

  it("multiplies a row by its count and fits every window", () => {
    renderPage();
    // Three bedroom windows: 3 × ₦16,000 = ₦48,000, plus ₦22,102.74 = ₦70,102.74;
    // fitting 4 × ₦5,000 = ₦20,000; total ₦90,102.74.
    fireEvent.change(rowFields(1).count, { target: { value: "3" } });
    expect(digits(figure("Blinds"))).toBe("70103");
    expect(digits(figure("Fitting"))).toBe("20000");
    expect(digits(figure("Total before tax"))).toBe("90103");
    // Unticking fitting drops it to zero, not to "needs a price".
    fireEvent.click(screen.getByLabelText("Include fitting"));
    expect(digits(figure("Fitting"))).toBe("0");
    expect(digits(figure("Total before tax"))).toBe("70103");
  });

  it("converts the schedule when the visitor switches to metres", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Metres" }));
    // 4 ft → 1.22 m and 3 ft → 0.91 m, so the bedroom is now 0.91 × 1.22:
    // 1.1102 × 1.1 × 12,500 = ₦15,265 → still the ₦16,000 minimum.
    expect((rowFields(0).width as HTMLInputElement).value).toBe("1.22");
    expect((rowFields(1).width as HTMLInputElement).value).toBe("0.91");
    expect(digits(figure("Blinds"))).toBe("38103");
  });

  it("asks for an extra's price instead of quoting a motorised blind without it", () => {
    renderPage();
    fireEvent.click(rowFields(0).motorised);
    expect(figure("Extras")).toBe("Needs a price");
    expect(figure("Total before tax")).toBe("Needs a price");
    fireEvent.change(screen.getByPlaceholderText("Per window, motor and remote"), {
      target: { value: "60000" },
    });
    expect(digits(figure("Extras"))).toBe("60000");
    expect(digits(figure("Total before tax"))).toBe("108103");
  });

  it("asks for a local rate in a market without a verified book", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Market"), {
      target: { value: "GB" },
    });
    expect(figure("Blinds")).toBe("Needs a price");
    expect(screen.getByText("This needs a local rate")).toBeTruthy();
    // GB opens in metres: 1.22 × 1.22 and 0.91 × 1.22 at a quoted £40/m²:
    // 1.63724 × 40 = 65.49; 1.1102 × 1.1 × 40 = 48.85; blinds £114.34.
    fireEvent.change(
      screen.getByText(/^Rate per m2/).parentElement!.querySelector("input")!,
      { target: { value: "40" } },
    );
    expect(digits(figure("Blinds"))).toBe("114");
  });

  it("names each line of the shared quote by its blind type", () => {
    renderPage();
    fireEvent.click(rowFields(1).cassette);
    const lines = shared.last.lineItems.map((l: any) => l.quantity);
    expect(lines[0]).toBe("1 × Day and night");
    expect(lines[1]).toBe("1 × Roller with cassette");
    expect(lines.join(" ")).not.toMatch(/true|false/);
  });

  it("Start over clears typed extras and returns to the opening market", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Market"), {
      target: { value: "GB" },
    });
    fireEvent.change(screen.getByPlaceholderText("Per window, motor and remote"), {
      target: { value: "60000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect((screen.getByLabelText("Market") as HTMLSelectElement).value).toBe("NG");
    expect(
      (screen.getByPlaceholderText("Per window, motor and remote") as HTMLInputElement).value,
    ).toBe("");
    expect(digits(figure("Total before tax"))).toBe("48103");
  });
});
