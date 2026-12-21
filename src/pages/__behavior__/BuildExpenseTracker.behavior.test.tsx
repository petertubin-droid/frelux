/**
 * Diaspora build expense tracker: a sponsor abroad logs money sent to site.
 * Errors here misstate what was spent, so the totals are hand-worked.
 *
 *   $1,000 at ₦1,500/$ = ₦1,500,000
 *   $500 at ₦1,601/$   = ₦800,500
 *   total ₦2,300,500 for $1,500 → average ₦1,533.67/$
 *   default NG budget ₦75,000,000; less Preliminaries ₦2,500,000 = ₦72,500,000
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BuildExpenseTracker from "@/pages/BuildExpenseTracker";

function mount() {
  return render(
    <MemoryRouter>
      <BuildExpenseTracker />
    </MemoryRouter>,
  );
}
const set = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const card = (heading: string) =>
  screen.getByText(heading).closest("div.rounded-xl") as HTMLElement;

function record(title: string, amount: string, rate: string, vendor = "") {
  fireEvent.click(screen.getByRole("button", { name: /Log Disbursement/ }));
  set(/Description/, title);
  if (vendor) set(/Vendor \/ Recipient/, vendor);
  set(/Sponsor Amount/, amount);
  set(/Entered Exchange Rate/, rate);
  fireEvent.click(screen.getByRole("button", { name: "Record Disbursement" }));
}

beforeEach(() => localStorage.clear());

describe("BuildExpenseTracker: recording money sent to site", () => {
  it("will not record without a purpose, an amount and a real rate", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: /Log Disbursement/ }));
    const save = screen.getByRole("button", { name: "Record Disbursement" });
    expect(save).toBeDisabled();
    set(/Description/, "Foundation blocks");
    expect(save).toBeDisabled(); // exchange rate still 0
    set(/Entered Exchange Rate/, "1500");
    expect(save).toBeEnabled();
    set(/Sponsor Amount/, "0");
    expect(save).toBeDisabled();
    set(/Sponsor Amount/, "-20");
    expect(save).toBeDisabled();
  });

  it("shows the site equivalent of the amount at the entered rate", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: /Log Disbursement/ }));
    set(/Sponsor Amount/, "1000");
    set(/Entered Exchange Rate/, "1500");
    expect(
      screen.getByText("Site Equivalent").nextElementSibling,
    ).toHaveTextContent("₦1,500,000");
  });

  it("totals two transfers at different rates and flags missing receipts", () => {
    mount();
    record("Foundation blocks", "1000", "1500");
    record("Roof timber", "500", "1601");
    expect(
      within(card("Total Disbursed")).getByText("₦2,300,500"),
    ).toBeVisible();
    expect(card("Total Disbursed")).toHaveTextContent("$1,500 entered as sent");
    expect(card("Total BOQ Budget")).toHaveTextContent("NGN/USD 1533.67");
    expect(card("Pending Contractor Receipts")).toHaveTextContent("₦2,300,500");
    expect(card("Pending Contractor Receipts")).toHaveTextContent(
      "2 disbursements missing proof",
    );
    expect(card("Receipts Attached")).toHaveTextContent("₦0");
  });

  it("locks the funding currency once a transfer is logged so totals never mix", () => {
    mount();
    const currency = screen.getByLabelText("Sponsor funding currency");
    fireEvent.change(currency, { target: { value: "GBP" } });
    record("Survey fees", "200", "2000");
    expect(currency).toBeDisabled();
    expect(card("Total Disbursed")).toHaveTextContent("£200 entered as sent");
  });

  it("keeps the ledger and its currency after the page is reopened", () => {
    const first = mount();
    fireEvent.change(screen.getByLabelText("Sponsor funding currency"), {
      target: { value: "GBP" },
    });
    record("Survey fees", "200", "2000");
    first.unmount();
    mount();
    expect(card("Total Disbursed")).toHaveTextContent("₦400,000");
    expect(card("Total Disbursed")).toHaveTextContent("£200 entered as sent");
    expect(screen.getByLabelText("Sponsor funding currency")).toHaveValue(
      "GBP",
    );
  });

  it("clamps a negative category budget to zero in the total", () => {
    mount();
    expect(card("Total BOQ Budget")).toHaveTextContent("₦75,000,000");
    set(/Preliminaries & Approvals budget/, "-500");
    expect(
      screen.getByLabelText(/Preliminaries & Approvals budget/),
    ).toHaveValue(0);
    expect(card("Total BOQ Budget")).toHaveTextContent("₦72,500,000");
  });

  it("finds a transfer by vendor and removes it only after confirming", () => {
    mount();
    record("Foundation blocks", "1000", "1500", "Adeyemi Blocks");
    record("Roof timber", "500", "1601", "Okafor Timber");
    fireEvent.change(screen.getByPlaceholderText(/Search disbursements/), {
      target: { value: "okafor" },
    });
    expect(screen.queryByText("Foundation blocks")).toBeNull();
    expect(screen.getByText("Roof timber")).toBeVisible();

    const confirm = vi.fn().mockReturnValueOnce(false);
    vi.stubGlobal("confirm", confirm);
    fireEvent.click(screen.getByRole("button", { name: /remove|delete/i }));
    expect(screen.getByText("Roof timber")).toBeVisible();
    confirm.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("button", { name: /remove|delete/i }));
    expect(screen.queryByText("Roof timber")).toBeNull();
    expect(card("Total Disbursed")).toHaveTextContent("₦1,500,000");
    vi.unstubAllGlobals();
  });
});
