/**
 * Behaviour: Building Permit and Setback Guide (/planning-approvals).
 *
 * The page and the real planning data run. Only the visitor's market and the
 * ad slots stand in, so assertions are on what a builder reads and picks.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const marketState = { code: "NG" };
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({ ...actual.useMarket(), marketCode: marketState.code }),
  };
});
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import PlanningApprovals from "@/pages/PlanningApprovals";

const ui = () => (
  <MemoryRouter>
    <PlanningApprovals />
  </MemoryRouter>
);
const country = () => screen.getByLabelText(/^country/i) as HTMLSelectElement;
const card = () => screen.getByRole("article");
const search = () => screen.getByRole("searchbox", { name: /search the guide/i });

beforeEach(() => {
  marketState.code = "NG";
});

describe("Planning approvals guide, as a builder uses it", () => {
  it("a Nigerian visitor opens on the FCT, with the portal the office was checked on", () => {
    render(ui());
    expect(country().value).toBe("NG");
    expect(
      (screen.getByLabelText(/state or territory/i) as HTMLSelectElement).value,
    ).toBe("ng-fct");
    expect(within(card()).getByText(/FCT Development Control Department/)).toBeInTheDocument();
    const portal = within(card()).getByRole("link", { name: /open the authority portal/i });
    expect(portal).toHaveAttribute("href", "https://fcta.gov.ng");
    expect(within(card()).getByText(/checked\s+2026-11-11/)).toBeInTheDocument();
  });

  it("a visitor in Ghana opens on Ghana, with no state picker and no Nigerian wording", () => {
    marketState.code = "GH";
    render(ui());
    expect(country().value).toBe("GH");
    expect(screen.queryByLabelText(/state or territory/i)).toBeNull();
    expect(within(card()).getByText(/^The district assembly/)).toBeInTheDocument();
    expect(within(card()).getAllByText(/Act 925/).length).toBeGreaterThan(0);
    expect(within(card()).getByText("Set by the local scheme")).toBeInTheDocument();
    expect(within(card()).getByText(/no figure is reproduced here/i)).toBeInTheDocument();
    expect(within(card()).queryByText(/state secretariat/i)).toBeNull();
    expect(within(card()).getByText(/Ghana's planning framework/)).toBeInTheDocument();
  });

  it("a market the guide does not cover falls back to Nigeria, not an empty page", () => {
    marketState.code = "XX";
    render(ui());
    expect(country().value).toBe("NG");
    expect(within(card()).getByText(/FCT Development Control Department/)).toBeInTheDocument();
  });

  it("follows the market when it resolves late, but never overrides the visitor's pick", async () => {
    const user = userEvent.setup();
    const { rerender } = render(ui());
    expect(country().value).toBe("NG");
    marketState.code = "GB";
    rerender(ui());
    expect(country().value).toBe("GB");
    expect(within(card()).getByText(/Town and Country Planning Act 1990/)).toBeInTheDocument();

    await user.selectOptions(country(), "KE");
    expect(within(card()).getByText(/county government/i)).toBeInTheDocument();
    marketState.code = "GH";
    rerender(ui());
    expect(country().value).toBe("KE");
    expect(within(card()).getByText(/Physical and Land Use Planning Act 2019/)).toBeInTheDocument();
  });

  it("picking Lagos shows LASPPPA, its setback badge and its portal", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.selectOptions(screen.getByLabelText(/state or territory/i), "ng-lagos");
    expect(screen.getByRole("heading", { level: 2, name: "Lagos building permit" })).toBeInTheDocument();
    expect(within(card()).getByText(/\(LASPPPA\)/)).toBeInTheDocument();
    expect(within(card()).getByText("National norm, confirm in writing")).toBeInTheDocument();
    expect(
      within(card()).getByRole("link", { name: /open the authority portal/i }),
    ).toHaveAttribute("href", "https://lagosppa.gov.ng");
    // Every setback row carries its basis.
    const rows = within(card()).getAllByRole("row").slice(1);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(within(row).getAllByRole("cell")[2].textContent?.trim()).not.toBe("");
    }
  });

  it("searching an authority finds one result; picking it opens it and clears the search", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.type(search(), "kasupda");
    expect(screen.getByRole("status")).toHaveTextContent("1 matching jurisdiction");
    expect(screen.getByRole("status")).not.toHaveTextContent("jurisdictions");
    await user.click(screen.getByRole("button", { name: /kaduna/i }));
    expect(search()).toHaveValue("");
    expect(screen.queryByRole("status")).toBeNull();
    expect(
      (screen.getByLabelText(/state or territory/i) as HTMLSelectElement).value,
    ).toBe("ng-kaduna");
    expect(within(card()).getByText(/^Kaduna State Urban Planning/)).toBeInTheDocument();
  });

  it("search reaches other countries and moves the country picker with the pick", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.type(search(), "Act 925");
    await user.click(screen.getByRole("button", { name: /ghana/i }));
    expect(country().value).toBe("GH");
    expect(within(card()).getByText(/^The district assembly/)).toBeInTheDocument();
  });

  it("a search with no match says so instead of a bare zero", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.type(search(), "zzqx");
    expect(screen.getByRole("status")).toHaveTextContent("0 matching jurisdictions");
    expect(screen.getByText(/matches\s+“zzqx”/)).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: /\// })).toHaveLength(0);
  });
});
