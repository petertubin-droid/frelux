/**
 * The specialist shell supplies the shared chrome.
 *
 * The audit of 3 Dec 2026 found the five pages built on this shell had no ad
 * slot and no guide, because the shell supplied neither. These tests pin the
 * two additions: every page inherits the ad slot, and a guide renders when the
 * config provides one (and stays out of the page when it does not).
 */

import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import SpecialistToolPage, {
  type SpecialistToolConfig,
} from "../SpecialistToolPage";
import type { SpecialistResult } from "@/lib/estimation/specialist/types";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

vi.mock("@/components/ui/AdSlot", () => ({
  default: ({ slotKey }: { slotKey: string }) => (
    <div data-testid="ad-slot" data-slot={slotKey} />
  ),
}));

function result(): SpecialistResult {
  return {
    lines: [],
    checks: [],
    warnings: [],
    assumptions: ["Dimensions are the user's own."],
    summary: [{ label: "Volume", value: 1, unit: "m³" }],
  };
}

function config(over: Partial<SpecialistToolConfig> = {}): SpecialistToolConfig {
  return {
    route: "/test-specialist",
    toolName: "Test specialist tool",
    fileSlug: "test-specialist",
    defaults: { scalars: { length: "2" }, rows: {} },
    groups: [
      {
        key: "main",
        title: "Dimensions",
        fields: [{ key: "length", label: "Length", unit: "m" }],
      },
    ],
    compute: () => result(),
    disclaimer: "Indicative quantities only.",
    scopeNote: "Not a structural design.",
    ...over,
  };
}

const renderPage = (over: Partial<SpecialistToolConfig> = {}) =>
  render(
    <MemoryRouter>
      <SpecialistToolPage config={config(over)} />
    </MemoryRouter>,
  );

describe("SpecialistToolPage shared chrome", () => {
  it("renders the calculator ad slot for every specialist tool", () => {
    renderPage();
    const slot = screen.getByTestId("ad-slot");
    expect(slot).toBeInTheDocument();
    expect(slot).toHaveAttribute("data-slot", "calculator_native");
  });

  it("renders the guide when the config provides one", () => {
    renderPage({
      guide: {
        slug: "test-specialist",
        heading: "How this specialist tool works",
        howItWorks: ["Enter the dimensions.", "Read the quantities."],
        workedExample: {
          intro: "A 2 m run.",
          steps: [
            { label: "Length", value: "2 m" },
            { label: "Volume", value: "1 m³" },
          ],
          result: "1 m³",
        },
        ratioTable: {
          caption: "Coverage",
          columns: ["Run", "Volume"],
          rows: [["1 m", "0.5 m³"]],
        },
        faqs: [{ question: "Is this a design?", answer: "No." }],
        limits: "It does not replace a designer.",
      },
    });
    expect(
      screen.getByRole("heading", { name: /How this specialist tool works/i }),
    ).toBeInTheDocument();
  });

  it("stays quiet when no guide is supplied, rather than rendering an empty one", () => {
    renderPage();
    expect(screen.queryByText(/How this specialist tool works/i)).toBeNull();
  });
});
