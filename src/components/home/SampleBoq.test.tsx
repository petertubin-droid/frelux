import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import SampleBoq from "@/components/home/SampleBoq";

vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (key: string) => key, language: "en" }),
}));

vi.mock("@/hooks/useScrollReveal", () => ({
  useScrollReveal: () => ({ current: null }),
}));

const renderSection = () =>
  render(
    <MemoryRouter>
      <SampleBoq />
    </MemoryRouter>,
  );

describe("SampleBoq", () => {
  it("shows every line with its quantity, unit and rate", () => {
    renderSection();
    const table = screen.getByRole("table");
    expect(
      within(table).getByText("FRELUX Matt paint, 20 L pail"),
    ).toBeTruthy();
    expect(within(table).getByText("Painter labour")).toBeTruthy();
    expect(within(table).getByText("NGN 200,000")).toBeTruthy();
    expect(within(table).getByText("NGN 367,400")).toBeTruthy();
  });

  it("marks the line with no verified price as unpriced and keeps it out of the subtotal", () => {
    renderSection();
    const table = screen.getByRole("table");
    expect(within(table).getByText("unpriced")).toBeTruthy();
    expect(within(table).getByText("not in subtotal")).toBeTruthy();
    expect(
      screen.getByText(/has no verified price, so it is shown as unpriced/i),
    ).toBeTruthy();
  });

  it("says tax is not determined rather than showing a rate", () => {
    renderSection();
    expect(screen.getByText("tax_not_determined")).toBeTruthy();
    expect(screen.getByText(/Tax is never assumed/i)).toBeTruthy();
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it("offers the PDF download and the way to build one", () => {
    renderSection();
    const download = screen.getByRole("link", {
      name: /download the sample pdf/i,
    }) as HTMLAnchorElement;
    expect(download.getAttribute("href")).toBe(
      "/samples/frelux-sample-boq.pdf",
    );
    expect(download.hasAttribute("download")).toBe(true);

    const build = screen.getByRole("link", { name: /build your own boq/i });
    expect(build.getAttribute("href")).toBe("/boq-generator/");
  });

  it("names the payment rails it actually supports", () => {
    renderSection();
    for (const rail of [
      "Paystack",
      "Flutterwave",
      "NOWPayments",
      "BTCPay Server",
    ]) {
      expect(screen.getByText(rail)).toBeTruthy();
    }
  });

  it("is labelled as an illustrative example, not a live project", () => {
    renderSection();
    expect(screen.getByText(/illustrative example/i)).toBeTruthy();
    expect(
      screen.getByText(/rates show the layout, not current market prices/i),
    ).toBeTruthy();
  });
});
