import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/seo", async (orig) => ({
  ...(await orig<typeof import("@/lib/seo")>()),
  useSeo: vi.fn(),
}));

import CementPriceReport from "@/pages/CementPriceReport";
import { useSeo } from "@/lib/seo";
import { buildCementReport, cementReportCitation, cementReportMeta } from "@/lib/price-report/cement-price-report";

const report = buildCementReport();
const renderPage = () =>
  render(
    <MemoryRouter>
      <CementPriceReport />
    </MemoryRouter>,
  );

describe("Cement price report page", () => {
  it("shows one table row per reported country with price, per-kg and date", () => {
    renderPage();
    const table = screen.getByRole("table", { name: /cement by country/i });
    expect(within(table).getAllByRole("row")).toHaveLength(report.rows.length + 1);
    const ng = screen.getByTestId("cement-row-NG");
    expect(within(ng).getByRole("rowheader").textContent).toBe("Nigeria");
    expect(ng.textContent).toContain("NGN 12,500");
    expect(ng.textContent).toContain("NGN 250");
    expect(ng.textContent).toContain("10 October 2026");
  });

  it("states the check window and the edition", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cement prices by country");
    expect(screen.getByText(/Price report · December 2026/)).toBeTruthy();
    const times = screen.getAllByText(/5 October 2026|3 December 2026/, { selector: "time" });
    expect(times.map((t) => t.getAttribute("dateTime"))).toEqual(
      expect.arrayContaining([report.oldestCheck, report.newestCheck]),
    );
  });

  it("lists the markets it leaves out and why", () => {
    renderPage();
    const left = screen.getByTestId("cement-excluded");
    expect(left.textContent).toContain("France (indicative or unverified)");
  });

  it("offers the data as a CSV download named after the edition", () => {
    renderPage();
    const link = screen.getByRole("link", { name: /Download CSV/i });
    expect(link.getAttribute("download")).toBe(`frelux-cement-prices-${report.edition}.csv`);
    const csv = decodeURIComponent(link.getAttribute("href")!.replace(/^data:text\/csv;charset=utf-8,/, ""));
    expect(csv.split("\n")[0]).toMatch(/^country,market,product/);
    expect(csv).toContain("Nigeria,NG,");
  });

  it("copies the citation", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderPage();
    expect(screen.getByTestId("cement-citation").textContent).toBe(cementReportCitation(report));
    fireEvent.click(screen.getByRole("button", { name: /Copy citation/i }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(cementReportCitation(report)));
    expect(await screen.findByText("Citation copied")).toBeTruthy();
  });

  it("sets its title, description and canonical path", () => {
    renderPage();
    const meta = cementReportMeta(report);
    expect(useSeo).toHaveBeenCalledWith({
      title: meta.title,
      description: meta.description,
      canonicalPath: "/cement-price-report",
    });
  });

  it("links to the price index and the block calculator", () => {
    renderPage();
    expect(screen.getByRole("link", { name: /Full material price index/i }).getAttribute("href")).toBe("/material-price-index");
    expect(screen.getByRole("link", { name: /block and cement calculator/i }).getAttribute("href")).toBe("/masonry-calculator");
  });
});
