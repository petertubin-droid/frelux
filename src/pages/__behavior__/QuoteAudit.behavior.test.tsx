import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import QuoteCheck from "@/pages/QuoteCheck";

const h = vi.hoisted(() => ({
  market: {
    marketCode: "NG",
    market: { countryName: "Nigeria", currencyCode: "NGN" },
  },
  resolve: null as null | ((role: string) => Promise<unknown>),
}));

const mappings = [
  {
    market: "NG",
    role: "cement",
    material_slug: "cement-50kg",
    display_name: "Cement 50kg",
    unit_label: "bag",
    notes: null,
  },
  {
    market: "NG",
    role: "sand",
    material_slug: "sharp-sand",
    display_name: "Sharp sand",
    unit_label: "m3",
    notes: null,
  },
];

const price = (role: string) =>
  Promise.resolve({
    role,
    resolved_market: h.market.marketCode,
    material: { name: role === "cement" ? "Cement 50kg" : "Sharp sand" },
    price: { price: role === "cement" ? 8500 : 20000 },
    evidence: "supplier_verified",
  });

vi.mock("@/lib/estimation/market-materials", () => ({
  fetchMarketRoleMappings: vi.fn(() => Promise.resolve(mappings)),
  resolveMaterialPriceByRole: vi.fn((role: string) =>
    h.resolve ? h.resolve(role) : price(role),
  ),
  evidenceSentence: vi.fn(() => "Verified supplier price."),
}));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => h.market,
  useSeoOfferCurrency: () => h.market.market.currencyCode,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import {
  saveBaseline,
  type EstimateBaseline,
} from "@/lib/quote-audit/estimate-baseline";
import { QUOTE_BUDGET_KEY } from "@/lib/build-tracker/tracker-store";

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

function renderPage(entry = "/quote-check") {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/quote-check" element={<QuoteCheck />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function ready() {
  await waitFor(() =>
    expect(screen.getAllByRole("option", { name: "Cement 50kg" }).length).toBe(
      1,
    ),
  );
}

function paste(text: string) {
  fireEvent.click(screen.getByRole("button", { name: /paste quote text/i }));
  fireEvent.change(screen.getByLabelText(/quote text/i), {
    target: { value: text },
  });
  fireEvent.click(screen.getByRole("button", { name: /read these lines/i }));
}

const baseline: EstimateBaseline = {
  version: 1,
  source: "build-to-roof",
  projectName: "Lekki bungalow",
  marketCode: "NG",
  currencyCode: "NGN",
  createdAt: "2026-12-01T10:00:00.000Z",
  floorAreaM2: 120,
  floors: 1,
  stages: [
    {
      stage: "foundation",
      label: "Foundation",
      materials: 700_000,
      labour: 300_000,
      total: 1_000_000,
    },
    {
      stage: "walls",
      label: "Walls",
      materials: 1_500_000,
      labour: 500_000,
      total: 2_000_000,
    },
  ],
  materials: [],
  labourTotal: 800_000,
  materialsTotal: 2_200_000,
  contingency: 0,
  grandTotal: 3_000_000,
};

beforeEach(() => {
  h.market = {
    marketCode: "NG",
    market: { countryName: "Nigeria", currencyCode: "NGN" },
  };
  h.resolve = null;
  localStorage.clear();
  sessionStorage.clear();
});

describe("Quote Check: auditing a contractor's quote", () => {
  it("reads a pasted WhatsApp quote into lines and catches the padded total and the big upfront payment", async () => {
    renderPage();
    await ready();
    paste(
      "100 bags cement @ 9,000\nSharp sand 10 m3 @ 25,000\nTotal: 1,300,000\n70% upfront, balance on completion",
    );

    await waitFor(() => expect(screen.getByText("Line 2")).toBeInTheDocument());
    expect(
      screen.getByText(/Read 2 lines from pasted text/),
    ).toBeInTheDocument();
    // The quote's own total and its payment terms were taken off the message.
    expect(screen.getByLabelText(/quote's own total/i)).toHaveValue("1300000");
    expect(screen.getByLabelText(/payment terms/i)).toHaveValue(
      "70% upfront, balance on completion",
    );

    const findings = await screen.findByRole("heading", {
      name: /what to look at/i,
    });
    const list = within(findings.parentElement as HTMLElement);
    expect(
      list.getByText(
        /The lines add up to ₦1,150,000; the quote's total says ₦1,300,000/,
      ),
    ).toBeInTheDocument();
    expect(
      list.getByText(/70% is asked before the work starts/),
    ).toBeInTheDocument();
    // Questions ready to send.
    const ask = screen.getByRole("link", {
      name: /send questions on whatsapp/i,
    });
    expect(ask.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(decodeURIComponent(ask.getAttribute("href")!)).toMatch(
      /What is the extra ₦150,000 for\?/,
    );
  });

  it("matches read lines to the price book, so an over-priced line is still called out", async () => {
    renderPage();
    await ready();
    paste("100 bags cement @ 9,000\nSharp sand 10 m3 @ 25,000");
    await waitFor(() =>
      expect(
        within(screen.getByText("Line 2").closest("article")!).getByText(
          "Above market",
        ),
      ).toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(
        within(screen.getByText("Line 1").closest("article")!).getByText(
          "Fair",
        ),
      ).toBeInTheDocument(),
    );
    // "bags" on the quote became the price book's "bag".
    expect(
      within(screen.getByText("Line 1").closest("article")!).getByLabelText(
        /^unit$/i,
      ),
    ).toHaveValue("bag");
  });

  it("compares each stage with the attached estimate and names the stage that is far too high", async () => {
    saveBaseline(baseline);
    renderPage("/quote-check?from=estimate");
    await ready();
    expect(screen.getByText(/Your estimate is attached/)).toBeInTheDocument();
    expect(
      screen.getByText(/Lekki bungalow, Build-to-Roof estimate of 2026-12-01/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/project name/i)).toHaveValue(
      "Lekki bungalow",
    );

    paste(
      "Foundation complete (labour and materials) = 1,600,000\nBlockwork walls complete = 2,100,000",
    );
    const table = await screen.findByRole("table", {
      name: /quoted and estimated cost of each stage/i,
    });
    const foundation = within(table).getByRole("row", { name: /foundation/i });
    expect(foundation).toHaveTextContent("₦1,600,000");
    expect(foundation).toHaveTextContent("₦1,000,000");
    expect(foundation).toHaveTextContent(/Far too high \+60%/);
    expect(
      within(table).getByRole("row", { name: /walls/i }),
    ).toHaveTextContent(/In line \+5%/);
  });

  it("removes the estimate when asked, and then judges on the price book alone", async () => {
    saveBaseline(baseline);
    renderPage();
    await ready();
    fireEvent.click(
      screen.getByRole("button", { name: /remove the estimate/i }),
    );
    expect(screen.getByText("No Frelux estimate attached")).toBeInTheDocument();
    expect(localStorage.getItem("frelux:estimate-baseline:v1")).toBeNull();
  });

  it("does not compare with an estimate priced in another currency", async () => {
    saveBaseline({ ...baseline, marketCode: "GH", currencyCode: "GHS" });
    renderPage();
    await ready();
    expect(screen.getByRole("note")).toHaveTextContent(
      /priced for market GH in GHS/,
    );
    paste("Foundation complete = 1,600,000");
    await screen.findByRole("heading", { name: /ask the contractor/i });
    expect(
      screen.queryByRole("table", { name: /quoted and estimated/i })
        ?.textContent ?? "",
    ).not.toMatch(/Far too high/);
  });

  it("reads an uploaded CSV quote", async () => {
    renderPage();
    await ready();
    const csv = new File(
      [
        'Description,Qty,Unit,Rate,Amount\n"Iron rod 12mm",120,lengths,7800,"936,000"\n',
      ],
      "quote.csv",
      { type: "text/csv" },
    );
    fireEvent.change(screen.getByLabelText("Quote file"), {
      target: { files: [csv] },
    });
    await waitFor(() =>
      expect(
        screen.getByText(/Read 1 line from quote.csv \(spreadsheet\)/),
      ).toBeInTheDocument(),
    );
    const card = within(screen.getByText("Line 1").closest("article")!);
    expect(card.getByLabelText(/quantity/i)).toHaveValue(120);
    expect(card.getByLabelText(/quoted rate per unit/i)).toHaveValue(7800);
    expect(card.getByLabelText(/line amount/i)).toHaveValue(936000);
  });

  it("explains a file it cannot read instead of failing quietly", async () => {
    renderPage();
    await ready();
    const doc = new File(["x"], "quote.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    fireEvent.change(screen.getByLabelText("Quote file"), {
      target: { files: [doc] },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(/can't be read/);
  });

  it("tells the visitor when pasted text has no prices", async () => {
    renderPage();
    await ready();
    paste("Hello sir, I will send the quote tomorrow");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /No prices could be read/,
    );
  });

  it("checks a lump sum entered by hand, and puts a line in the stage the owner picks", async () => {
    saveBaseline(baseline);
    renderPage();
    await ready();
    const card = within(screen.getByText("Line 1").closest("article")!);
    fireEvent.change(card.getByLabelText(/description/i), {
      target: { value: "Everything for the substructure" },
    });
    fireEvent.change(card.getByLabelText(/line amount/i), {
      target: { value: "1500000" },
    });
    fireEvent.change(card.getByLabelText(/stage of the build/i), {
      target: { value: "foundation" },
    });
    const table = await screen.findByRole("table", {
      name: /quoted and estimated/i,
    });
    expect(
      within(table).getByRole("row", { name: /foundation/i }),
    ).toHaveTextContent(/Far too high \+50%/);
    expect(
      screen.getByText(/lump sum with no quantities/i),
    ).toBeInTheDocument();
  });

  it("hands the agreed quote to Track My Build, stage by stage", async () => {
    renderPage();
    await ready();
    fireEvent.change(screen.getByLabelText(/contractor's name/i), {
      target: { value: "Emeka" },
    });
    paste(
      "Foundation complete = 1,600,000\nBlockwork walls complete = 2,100,000\n100 bags cement @ 9,000",
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: /track this build with this quote/i,
      }),
    );
    expect(screen.getByTestId("where")).toHaveTextContent(
      "/track-my-build?from=quote",
    );
    const handoff = JSON.parse(sessionStorage.getItem(QUOTE_BUDGET_KEY)!);
    expect(handoff.label).toBe("Emeka's quote (pasted text)");
    expect(handoff.budgets).toEqual({
      foundation: 1_600_000,
      walls: 2_100_000,
    });
    expect(handoff.unassigned).toBe(900_000);
    expect(handoff.currencyCode).toBe("NGN");
  });
});
