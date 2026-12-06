/**
 * Accessibility gate.
 *
 * The repo had no automated accessibility check, so the two unnamed controls
 * that were already red on main had nothing catching them. This runs axe over
 * the components that carry form controls and fails on any serious or critical
 * violation, which is the class of defect that stops a screen reader user from
 * operating the page at all.
 */
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { axe } from "jest-axe";

import BuildExpenseTrackerComponent from "@/components/diaspora/BuildExpenseTrackerComponent";
import WhatsAppQuoteImportModal from "@/components/quote-check/WhatsAppQuoteImportModal";

const serious = (results: Awaited<ReturnType<typeof axe>>) =>
  results.violations.filter(
    (violation: { impact?: string | null }) =>
      violation.impact === "serious" || violation.impact === "critical",
  );

describe("accessibility", () => {
  it("the build expense tracker names every control", async () => {
    const { container } = render(<BuildExpenseTrackerComponent />);
    const found = serious(await axe(container));
    expect(
      found.map((v: { id: string; nodes: unknown[] }) => `${v.id}: ${v.nodes.length}`),
    ).toEqual([]);
  });

  it("the WhatsApp quote importer names every control", async () => {
    const { container } = render(
      <WhatsAppQuoteImportModal
        isOpen
        onClose={() => {}}
        onImportItems={() => {}}
        mappings={[]}
      />,
    );
    const found = serious(await axe(container));
    expect(
      found.map((v: { id: string; nodes: unknown[] }) => `${v.id}: ${v.nodes.length}`),
    ).toEqual([]);
  });
});
