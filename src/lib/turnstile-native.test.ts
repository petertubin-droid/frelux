import { describe, expect, it } from "vitest";
import { shouldUseTurnstile } from "@/lib/turnstile";

describe("Turnstile in the store app", () => {
  it("is skipped inside the native app, where it can never issue a valid token", () => {
    expect(shouldUseTurnstile("0x4AAAAAAF-p_V7JfcjyHG2q", true)).toBe(false);
  });

  it("still runs on the website", () => {
    expect(shouldUseTurnstile("0x4AAAAAAF-p_V7JfcjyHG2q", false)).toBe(true);
  });

  it("stays off when no site key is set", () => {
    expect(shouldUseTurnstile("", false)).toBe(false);
  });
});
