import { describe, expect, it } from "vitest";
import {
  ageInDays,
  classifyRow,
  computeDrift,
  evaluatePrice,
  isMarketVerified,
  marketOf,
  planWrites,
  resolveDuplicates,
  summariseMarkets,
  verificationVerdict,
  writePayload,
} from "../../../scripts/price-scan/plan.mjs";

const NOW = Date.parse("2026-12-15T06:00:00Z");

type Row = {
  ref_id: string;
  market: string;
  status: string;
  fetched_price: number;
  current_price: number | null;
  current_id: string | null;
  drift: number | null;
  source_verified: boolean;
  retailer: string;
};

const row = (overrides: Partial<Row>): Row => ({
  ref_id: "m1",
  market: "AU",
  status: "candidate",
  fetched_price: 11,
  current_price: 10,
  current_id: "p1",
  drift: 0.1,
  source_verified: true,
  retailer: "Plyco",
  ...overrides,
});

describe("marketOf", () => {
  it("uses the market column before the currency", () => {
    expect(marketOf({ market: "fr", currency: "EUR" })).toBe("FR");
  });

  it("does not file every EUR row under DE", () => {
    expect(marketOf({ market: null, currency: "EUR" })).toBe("EUR");
  });

  it("maps a currency only one market uses", () => {
    expect(marketOf({ market: null, currency: "AUD" })).toBe("AU");
  });
});

describe("classification", () => {
  it("flags an FX reference in either provenance column", () => {
    expect(
      classifyRow(
        {
          notes: "",
          price_source: "FX reference from NG",
          effective_date: "2026-12-01",
        },
        NOW,
      ),
    ).toBe("fx_reference");
  });

  it("marks a row stale only past the age limit", () => {
    expect(classifyRow({ effective_date: "2026-11-01" }, NOW)).toBe(
      "local_verified",
    );
    expect(classifyRow({ effective_date: "2026-10-01" }, NOW)).toBe("stale");
  });

  it("treats a missing or broken date as stale", () => {
    expect(ageInDays(null, NOW)).toBeGreaterThan(10_000);
    expect(ageInDays("not a date", NOW)).toBe(Infinity);
  });

  it("verifies a market only when its prices are its own and fresh", () => {
    expect(
      isMarketVerified({
        total: 4,
        local_verified: 4,
        fx_reference: 0,
        stale: 0,
      }),
    ).toBe(true);
    expect(
      isMarketVerified({
        total: 2,
        local_verified: 2,
        fx_reference: 0,
        stale: 0,
      }),
    ).toBe(false);
    expect(
      isMarketVerified({
        total: 4,
        local_verified: 3,
        fx_reference: 1,
        stale: 0,
      }),
    ).toBe(false);
  });

  it("writes the verdict in market order so the file only changes with the numbers", () => {
    const summary = summariseMarkets(
      [
        { market: "US", currency: "USD", effective_date: "2026-12-01" },
        { market: "AU", currency: "AUD", effective_date: "2026-12-01" },
      ],
      NOW,
    );
    expect(Object.keys(verificationVerdict(summary, "x").markets)).toEqual([
      "AU",
      "US",
    ]);
  });
});

describe("evaluatePrice", () => {
  it("never divides by a missing price", () => {
    expect(computeDrift(10, null)).toBeNull();
    expect(computeDrift(10, 0)).toBeNull();
  });

  it("treats a material with no price as a first price, not out of band", () => {
    expect(evaluatePrice(25, null).status).toBe("first_price");
  });

  it("sorts a price into unchanged, candidate or out of band", () => {
    expect(evaluatePrice(10.02, 10).status).toBe("unchanged");
    expect(evaluatePrice(13, 10).status).toBe("candidate");
    expect(evaluatePrice(32, 6.9).status).toBe("out_of_band");
  });

  it("rejects a zero or unreadable price", () => {
    expect(evaluatePrice(0, 10).status).toBe("unparsed");
    expect(evaluatePrice(Number.NaN, 10).status).toBe("unparsed");
  });
});

describe("resolveDuplicates", () => {
  it("lets only one retailer write a material per market", () => {
    const a = row({ retailer: "A", fetched_price: 13, drift: 0.3 });
    const b = row({ retailer: "B", fetched_price: 11, drift: 0.1 });
    const out = resolveDuplicates([a, b]);
    expect(out.map((r: Row) => r.status)).toEqual(["duplicate", "candidate"]);
  });

  it("prefers a confirmation over a change", () => {
    const change = row({ retailer: "A", drift: 0.2 });
    const same = row({
      retailer: "B",
      status: "unchanged",
      fetched_price: 10,
      drift: 0,
    });
    const out = resolveDuplicates([change, same]);
    expect(out.map((r: Row) => r.status)).toEqual(["duplicate", "unchanged"]);
  });

  it("picks the lower median for a first price", () => {
    const firsts = [30, 10, 20].map((p) =>
      row({
        status: "first_price",
        fetched_price: p,
        current_price: null,
        current_id: null,
        drift: null,
      }),
    );
    const out = resolveDuplicates(firsts);
    expect(
      out
        .filter((r: Row) => r.status === "first_price")
        .map((r: Row) => r.fetched_price),
    ).toEqual([20]);
  });

  it("keeps different markets apart", () => {
    const out = resolveDuplicates([
      row({ market: "AU" }),
      row({ market: "CA" }),
    ]);
    expect(out.every((r: Row) => r.status === "candidate")).toBe(true);
  });
});

describe("planWrites", () => {
  it("refuses a write from an unverified source", () => {
    const plan = planWrites([row({ source_verified: false })]);
    expect(plan.writes).toHaveLength(0);
    expect(plan.rows[0].status).toBe("unverified_source");
  });

  it("caps writes per run and defers the rest", () => {
    const rows = ["a", "b", "c"].map((id) => row({ ref_id: id }));
    const plan = planWrites(rows, { maxApply: 2 });
    expect(plan.writes).toHaveLength(2);
    expect(plan.rows[2].status).toBe("deferred");
  });

  it("re-dates confirmed rows without counting them as writes", () => {
    const plan = planWrites([row({ status: "unchanged" })], { maxApply: 0 });
    expect(plan.writes).toHaveLength(0);
    expect(plan.confirms).toHaveLength(1);
  });

  it("never writes an out-of-band price", () => {
    const plan = planWrites([row({ status: "out_of_band" })]);
    expect(plan.writes).toHaveLength(0);
    expect(plan.confirms).toHaveLength(0);
  });
});

describe("writePayload", () => {
  it("records the market, the source and the old price", () => {
    const payload = writePayload(
      {
        ...row({}),
        currency: "AUD",
        url: "https://plyco.com.au/products.json",
        product: "Basecoat 25 kg",
      },
      "2026-12-15",
    );
    expect(payload).toMatchObject({
      market: "AU",
      currency: "AUD",
      price: 11,
      is_active: true,
    });
    expect(payload.notes).toContain("was 10");
    expect(payload.source_url).toBe("https://plyco.com.au/products.json");
  });
});
