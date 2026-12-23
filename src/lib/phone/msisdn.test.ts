import { describe, expect, it } from "vitest";
import { toE164 } from "./msisdn";

describe("toE164", () => {
  it("replaces a Nigerian trunk zero with 234", () => {
    expect(toE164("0816 123 4567", "NG")).toBe("2348161234567");
    expect(toE164("0916-123-4567", "NG")).toBe("2349161234567");
  });

  it("keeps an already international number", () => {
    expect(toE164("+234 816 123 4567", "NG")).toBe("2348161234567");
  });

  it("handles the 00 international prefix", () => {
    expect(toE164("0044 7700 900123", "GB")).toBe("447700900123");
  });

  it("adds the dial code when the trunk zero is missing", () => {
    expect(toE164("8161234567", "NG")).toBe("2348161234567");
  });

  it("refuses a local number with no country to place it in", () => {
    expect(toE164("08161234567", null)).toBeNull();
    expect(toE164("08161234567", "ZZ")).toBeNull();
  });

  it("refuses input that cannot be a phone number", () => {
    expect(toE164("", "NG")).toBeNull();
    expect(toE164(null, "NG")).toBeNull();
    expect(toE164("12345", "NG")).toBeNull();
  });

  it("works for the other markets on the platform", () => {
    expect(toE164("07700900123", "GB")).toBe("447700900123");
    expect(toE164("0412 345 678", "AU")).toBe("61412345678");
    expect(toE164("0712 345 678", "KE")).toBe("254712345678");
  });
  it("has a dial code for every one of the 43 markets (S16c)", async () => {
    const { listTypologyMarkets } = await import("@/lib/engineering/typology-profile");
    const { DIAL_CODES } = await import("./msisdn");
    const markets = listTypologyMarkets().map((m) => m.code);
    expect(markets).toHaveLength(43);
    expect(markets.filter((c) => !DIAL_CODES[c])).toEqual([]);
  });

  it("reads local numbers in the 11 markets that had no dial code (S16c)", () => {
    expect(toE164("0664 123 4567", "AT")).toBe("436641234567");
    expect(toE164("0470 12 34 56", "BE")).toBe("32470123456");
    expect(toE164("20 12 34 56", "DK")).toBe("4520123456");
    expect(toE164("040 123 4567", "FI")).toBe("358401234567");
    expect(toE164("087 123 4567", "IE")).toBe("353871234567");
    expect(toE164("012-345 6789", "MY")).toBe("60123456789");
    expect(toE164("412 34 567", "NO")).toBe("4741234567");
    expect(toE164("0917 123 4567", "PH")).toBe("639171234567");
    expect(toE164("0300 1234567", "PK")).toBe("923001234567");
    expect(toE164("912 345 678", "PT")).toBe("351912345678");
    expect(toE164("081 234 5678", "TH")).toBe("66812345678");
  });

  it("new codes do not swallow existing markets' numbers (S16c)", () => {
    expect(toE164("08031234567", "NG")).toBe("2348031234567");
    expect(toE164("8161234567", "NG")).toBe("2348161234567");
    expect(toE164("+353 87 123 4567", "NG")).toBe("353871234567");
    expect(toE164("07700900123", "GB")).toBe("447700900123");
  });
});
