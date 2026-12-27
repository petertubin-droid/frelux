import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();

vi.mock("@/lib/supabase-lazy", () => ({
  isSupabaseConfigured: true,
  getSupabase: async () => ({ rpc }),
}));

import {
  completeRegistration,
  identityRequiredFor,
  needsRegistrationCompletion,
} from "./completion";

describe("who has to finish their registration", () => {
  it("holds an account the database marked unfinished", () => {
    expect(needsRegistrationCompletion({ registration_completed: false })).toBe(
      true,
    );
  });

  it("never holds a finished account, a profile that has not loaded, or an old row", () => {
    expect(needsRegistrationCompletion({ registration_completed: true })).toBe(
      false,
    );
    expect(needsRegistrationCompletion(null)).toBe(false);
    expect(needsRegistrationCompletion(undefined)).toBe(false);
    // A row written before the column existed reads as undefined, not false:
    // that user has been using the site and must not be locked out.
    expect(needsRegistrationCompletion({})).toBe(false);
  });

  it("asks only a client account for an identity document", () => {
    expect(identityRequiredFor("client")).toBe(true);
    expect(identityRequiredFor("pro_worker")).toBe(false);
    expect(identityRequiredFor(null)).toBe(false);
  });
});

describe("completeRegistration", () => {
  beforeEach(() => rpc.mockReset());

  it("sends the four fields to the database function", async () => {
    rpc.mockResolvedValue({
      data: [{ success: true, message: "Registration complete" }],
      error: null,
    });
    const result = await completeRegistration({
      phone: "+2348012345678",
      countryCode: "NG",
      identityType: "national_id",
      identityNumber: "12345678901",
    });
    expect(rpc).toHaveBeenCalledWith("complete_registration", {
      p_phone: "+2348012345678",
      p_country_code: "NG",
      p_identity_type: "national_id",
      p_identity_number: "12345678901",
    });
    expect(result).toEqual({ ok: true, message: "Registration complete" });
  });

  it("sends nulls for a worker who left the identity out", async () => {
    rpc.mockResolvedValue({ data: [{ success: true, message: "ok" }], error: null });
    await completeRegistration({ phone: "+2348012345678", countryCode: "NG" });
    expect(rpc).toHaveBeenCalledWith("complete_registration", {
      p_phone: "+2348012345678",
      p_country_code: "NG",
      p_identity_type: null,
      p_identity_number: null,
    });
  });

  it("reports the database's refusal rather than claiming success", async () => {
    rpc.mockResolvedValue({
      data: [{ success: false, message: "A client account needs the 11-digit NIN." }],
      error: null,
    });
    const result = await completeRegistration({
      phone: "+2348012345678",
      countryCode: "NG",
    });
    expect(result.ok).toBe(false);
    expect(result.message).toBe("A client account needs the 11-digit NIN.");
  });

  it("reports a transport failure as a failure", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Failed to fetch" } });
    const result = await completeRegistration({
      phone: "+2348012345678",
      countryCode: "NG",
    });
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/couldn't save/i);
  });
});
