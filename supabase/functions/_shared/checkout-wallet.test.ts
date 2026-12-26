// Unit tests for the wallet → checkout option mapping.
// Gates: an unknown or junk wallet must not narrow a checkout, Google Pay must
// ask for the card flow on both gateways, and a missing choice must leave the
// account's own channels alone.
import {
  flutterwavePaymentOptions,
  parseWallet,
  paystackChannels,
} from "./checkout-wallet.ts";
import { describe, expect, it } from "vitest";

describe("wallet parsing", () => {
  it("accepts Google Pay and nothing else", () => {
    expect(parseWallet("google_pay")).toBe("google_pay");
    expect(parseWallet("GOOGLE_PAY")).toBeNull();
    expect(parseWallet("apple_pay")).toBeNull();
    expect(parseWallet(undefined)).toBeNull();
    expect(parseWallet(null)).toBeNull();
    expect(parseWallet({ wallet: "google_pay" })).toBeNull();
  });
});

describe("Paystack channels", () => {
  it("sends card only for Google Pay", () => {
    expect(paystackChannels("google_pay")).toEqual(["card"]);
  });

  it("sends no channels when no wallet was chosen", () => {
    // Null means the request omits `channels`, so the account's own settings
    // decide which channels the page offers.
    expect(paystackChannels(null)).toBeNull();
  });
});

describe("Flutterwave payment options", () => {
  it("asks for the card flow for Google Pay", () => {
    expect(flutterwavePaymentOptions("google_pay")).toBe("card");
  });

  it("keeps the usual options otherwise", () => {
    expect(flutterwavePaymentOptions(null)).toBe("card,banktransfer,ussd");
  });
});
