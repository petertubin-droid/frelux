import { describe, it, expect } from "vitest";
import { ALL_43_MARKET_PROFILES } from "@/lib/international/market-context";
import {
  JOB_COUNTRIES,
  isJobCountry,
  jobCountryForMarket,
  jobCountryName,
  jobCountryOptions,
  jobCurrencyFor,
} from "./job-location";

describe("job countries", () => {
  it("lists every FRELUX market once", () => {
    const codes = JOB_COUNTRIES.map((c) => c.code);
    expect(codes).toHaveLength(ALL_43_MARKET_PROFILES.length);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of JOB_COUNTRIES) {
      expect(c.code).toMatch(/^[A-Z]{2}$/);
      expect(c.currency).toMatch(/^[A-Z]{3}$/);
    }
  });

  it("opens a visitor on their own market, with aliases folded", () => {
    expect(jobCountryForMarket("AT")).toBe("AT");
    expect(jobCountryForMarket("uk")).toBe("GB");
    expect(jobCountryForMarket(undefined)).toBe("NG");
    expect(jobCountryForMarket("ZZ")).toBe("NG");
    expect(isJobCountry("OTHER")).toBe(false);
    expect(isJobCountry("TG")).toBe(false);
    expect(isJobCountry("ph")).toBe(true);
  });

  it("prices a job in its country's currency", () => {
    expect(jobCurrencyFor("GH", "NGN")).toBe("GHS");
    expect(jobCurrencyFor("AT", "NGN")).toBe("EUR");
    expect(jobCurrencyFor("PK", "NGN")).toBe("PKR");
    expect(jobCurrencyFor("ZZ", "NGN")).toBe("NGN");
  });

  it("names countries in the visitor's language and sorts them for it", () => {
    expect(jobCountryName("DE", "fr")).toBe("Allemagne");
    expect(jobCountryName("DE", "en")).toBe("Germany");
    const names = jobCountryOptions("es").map((c) => c.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "es")));
  });
});
