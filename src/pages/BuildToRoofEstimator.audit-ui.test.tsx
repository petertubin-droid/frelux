import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BuildToRoofEstimator from "./BuildToRoofEstimator";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({
    user: { id: "test-user" },
    isAdmin: true,
    isPaid: true,
    loading: false,
  })),
}));
vi.mock("@/components/subscription/SubscriptionGate", () => ({
  SubscriptionGate: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/rewards", () => ({ trackBuildToRoofRewards: vi.fn() }));
vi.mock("@/components/ui/Toast", () => ({
  useToast: vi.fn(() => ({ showToast: vi.fn() })),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <BuildToRoofEstimator />
    </MemoryRouter>,
  );
}

describe("Build-to-Roof screen audit fixes", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    window.confirm = vi.fn().mockReturnValue(true);
  });

  it("tells screen readers which phase is current", () => {
    renderPage();
    const nav = screen.getByRole("navigation", { name: "Estimate phases" });
    const current = nav.querySelectorAll("[aria-current='step']");
    expect(current.length).toBe(1);
    expect(current[0].textContent).toMatch(/Envelope/);
    fireEvent.click(screen.getByRole("button", { name: /Assemblies/i }));
    const now = nav.querySelectorAll("[aria-current='step']");
    expect(now.length).toBe(1);
    expect(now[0].textContent).toMatch(/Assemblies/);
  });

  it("wraps the phase bar instead of hiding its scrollbar", () => {
    renderPage();
    const nav = screen.getByRole("navigation", { name: "Estimate phases" });
    expect(nav.className).toContain("flex-wrap");
    expect(nav.className).not.toContain("scrollbar-hide");
  });

  it("announces whether each assembly is on or off", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Assemblies/i }));
    const card = screen.getByText("Foundation").closest("[role='button']")!;
    expect(card.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(card);
    expect(card.getAttribute("aria-pressed")).toBe("false");
  });

  it("says what is still needed when the project name is only spaces", () => {
    renderPage();
    const name = screen.getAllByRole("textbox")[0] as HTMLInputElement;
    fireEvent.change(name, { target: { value: "   " } });
    expect(screen.getByTestId("btr-phase-missing")).toBeDefined();
    const next = screen.getByRole("button", { name: /Next/i });
    expect((next as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(name, { target: { value: "Ikeja house" } });
    expect(screen.queryByTestId("btr-phase-missing")).toBeNull();
    expect((next as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows calculation errors on the phase the user is on", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Assemblies/i }));
    for (const label of [
      "Foundation",
      "Superstructure Walls",
      "Roofing & Trusses",
    ]) {
      fireEvent.click(screen.getByText(label).closest("[role='button']")!);
    }
    fireEvent.click(
      screen.getByRole("button", { name: /Material & Labor Rates/i }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("btr-rates-standard")).toBeDefined(),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Generate Summary BOQ/i }),
    );
    const alert = await screen.findByTestId("btr-validation-errors");
    expect(alert.getAttribute("role")).toBe("alert");
    // Still on Phase 3, where the user pressed the button.
    expect(screen.getByText("Material & Labor Rates Mode")).toBeDefined();
  });

  it("switches to custom rates on an edit and restores the book rates on Standard", async () => {
    renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: /Material & Labor Rates/i }),
    );
    const standard = await screen.findByTestId("btr-rates-standard");
    await waitFor(() =>
      expect(standard.getAttribute("aria-pressed")).toBe("true"),
    );
    const cement = screen.getByLabelText(/^Cement per bag/i, {
      selector: "input",
    }) as HTMLInputElement;
    const original = cement.value;
    fireEvent.change(cement, { target: { value: "99999" } });
    fireEvent.blur(cement);
    expect(
      screen.getByTestId("btr-rates-custom").getAttribute("aria-pressed"),
    ).toBe("true");
    expect(screen.getByText(/Active: Custom Contractor Rates/)).toBeDefined();
    fireEvent.click(standard);
    expect(standard.getAttribute("aria-pressed")).toBe("true");
    const after = screen.getByLabelText(/^Cement per bag/i, {
      selector: "input",
    }) as HTMLInputElement;
    expect(after.value).toBe(original);
  });

  it("has one print/export action and keeps ads below the report, labelled", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Rates & Pricing/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /Generate Summary BOQ/i }),
    );
    await screen.findByText(/Export quote \(PDF\)/i);
    expect(screen.queryByText("Print Estimate")).toBeNull();
    const sponsored = screen.getByTestId("btr-sponsored");
    expect(sponsored.textContent).toMatch(/not part of your estimate/);
    const report = screen.getByText(/total floor area/i);
    // The sponsored section comes after the report in reading order.
    expect(
      report.compareDocumentPosition(sponsored) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("offers a separate frame mix that defaults to the concrete mix", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Assemblies/i }));
    expect(screen.getByLabelText(/Blinding cement \(parts\)/i)).toBeDefined();
    expect(screen.queryByLabelText(/Frame cement \(parts\)/i)).toBeNull();
    fireEvent.click(screen.getByTestId("btr-frame-mix-toggle"));
    const frameCement = screen.getByLabelText(
      /Frame cement \(parts\)/i,
    ) as HTMLInputElement;
    expect(frameCement.value).toBe("1");
    expect(
      (screen.getByLabelText(/Frame granite \(parts\)/i) as HTMLInputElement)
        .value,
    ).toBe("4");
  });

  it("says which value is still used when a number box is emptied", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Assemblies/i }));
    const frameToggle = screen.getByTestId("btr-frame-mix-toggle");
    fireEvent.click(frameToggle);
    const box = screen.getByLabelText(
      /Frame cement \(parts\)/i,
    ) as HTMLInputElement;
    fireEvent.change(box, { target: { value: "" } });
    expect(box.value).toBe("");
    expect(
      screen.getByText(/Empty: the estimate still uses 1\. Type a number/i),
    ).toBeDefined();
    fireEvent.blur(box);
    expect(box.value).toBe("1");
  });

  it("lists the sections of a long step and jumps to the one chosen", async () => {
    const scrolled: string[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function () {
      scrolled.push((this as HTMLElement).dataset.btrSection ?? "");
    };
    try {
      renderPage();
      fireEvent.click(screen.getByRole("button", { name: /Assemblies/i }));
      const nav = await screen.findByTestId("btr-section-nav");
      const links = Array.from(nav.querySelectorAll("button")).map(
        (b) => b.textContent,
      );
      expect(links).toEqual(
        expect.arrayContaining([
          "Foundation Details",
          "Block Specification",
          "Concrete Mix Ratio",
          "Roof Configuration",
        ]),
      );
      fireEvent.click(
        Array.from(nav.querySelectorAll("button")).find(
          (b) => b.textContent === "Roof Configuration",
        )!,
      );
      expect(scrolled).toEqual(["Roof Configuration"]);
      expect(document.activeElement?.textContent).toBe("Roof Configuration");
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });
});
