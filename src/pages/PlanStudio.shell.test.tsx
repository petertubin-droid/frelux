/**
 * The 3D shell, as a visitor meets it.
 *
 * Off until asked for, announced as a toggle, and opened without leaving the
 * board. The panel is lazy, so the button has to keep working while the
 * renderer loads.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG", currencyCode: "NGN", countryName: "Nigeria" },
    marketCode: "NG",
  }),
  useSeoOfferCurrency: () => "NGN",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "NGN",
    projectCurrencySymbol: "₦",
  }),
}));
// The renderer is not the subject here; the toggle and the panel are.
vi.mock("@/components/plans/PresetShell3D", () => ({
  default: ({ document }: { document: { name: string } }) => (
    <div data-testid="shell-3d">shell for {document.name}</div>
  ),
}));

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

describe("the studio's 3D shell", () => {
  beforeEach(() => window.localStorage.clear());

  it("stays closed until the visitor asks for it", () => {
    renderStudio();
    const toggle = screen.getByRole("button", { name: /Show 3D shell/i });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByTestId("shell-3d")).not.toBeInTheDocument();
  });

  it("opens the same drawing, and closes again", async () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Show 3D shell/i }));
    const shell = await screen.findByTestId("shell-3d");
    expect(shell).toHaveTextContent("shell for");
    const toggle = screen.getByRole("button", { name: /Hide 3D shell/i });
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(toggle);
    expect(screen.queryByTestId("shell-3d")).not.toBeInTheDocument();
  });

  it("keeps the shell in step with the drawing it names", async () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Show 3D shell/i }));
    const shell = await screen.findByTestId("shell-3d");
    // The studio starts from a named plan, so the shell must carry that name
    // rather than an empty placeholder.
    expect(shell.textContent).not.toBe("shell for ");
  });
});
