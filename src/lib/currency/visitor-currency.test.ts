/**
 * A first-time visitor with no saved estimate settings sees prices in their
 * own currency: ₦ in Nigeria (and when nothing can be detected), not dollars.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { activeCurrencyCode, visitorCountryCode } from "./active-currency";

function tz(zone: string) {
  const real = Intl.DateTimeFormat;
  vi.spyOn(Intl, "DateTimeFormat").mockImplementation(((...a: unknown[]) => {
    const f = new (
      real as unknown as new (...x: unknown[]) => Intl.DateTimeFormat
    )(...a);
    const ro = f.resolvedOptions.bind(f);
    f.resolvedOptions = () => ({ ...ro(), timeZone: zone });
    return f;
  }) as unknown as typeof Intl.DateTimeFormat);
}

function langs(list: string[]) {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(list);
  vi.spyOn(navigator, "language", "get").mockReturnValue(list[0] ?? "");
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("visitor currency with nothing saved", () => {
  it("a phone in Lagos with an en-US browser gets naira", () => {
    tz("Africa/Lagos");
    langs(["en-US"]);
    expect(visitorCountryCode()).toBe("NG");
    expect(activeCurrencyCode()).toBe("NGN");
  });

  it("nothing detectable falls back to naira, not dollars", () => {
    tz("Etc/UTC");
    langs(["en"]);
    expect(activeCurrencyCode()).toBe("NGN");
  });

  it("the market they chose wins over detection", () => {
    tz("Africa/Lagos");
    localStorage.setItem("frelux_market", "GH");
    expect(activeCurrencyCode()).toBe("GHS");
  });

  it("a visitor in New York still gets dollars", () => {
    tz("America/New_York");
    langs(["en-US"]);
    expect(activeCurrencyCode()).toBe("USD");
  });

  it("a currency saved in settings is kept", () => {
    tz("Africa/Lagos");
    localStorage.setItem(
      "frelux_global_settings_v1",
      JSON.stringify({ currencyCode: "eur" }),
    );
    expect(activeCurrencyCode()).toBe("EUR");
  });
});
