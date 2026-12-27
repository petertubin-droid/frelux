import { describe, expect, it } from "vitest";
import { derToRawSignature, endOfUtcDay, parseRewardCustomData, verifyAdMobCallback } from "./admob-ssv.ts";

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)));
const b64url = (b: Uint8Array) => b64(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** raw r||s → DER, the form AdMob sends. */
function rawToDer(raw: Uint8Array): Uint8Array {
  const int = (x: Uint8Array) => {
    let i = 0;
    while (i < x.length - 1 && x[i] === 0) i++;
    let v = x.subarray(i);
    if (v[0] & 0x80) v = Uint8Array.from([0, ...v]);
    return [0x02, v.length, ...v];
  };
  const body = [...int(raw.subarray(0, 32)), ...int(raw.subarray(32))];
  return Uint8Array.from([0x30, body.length, ...body]);
}

async function signedQuery(message: string, keyId = "3335741209") {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const raw = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, new TextEncoder().encode(message)));
  const spki = await crypto.subtle.exportKey("spki", pair.publicKey);
  return {
    query: `?${message}&signature=${b64url(rawToDer(raw))}&key_id=${keyId}`,
    keys: async () => [{ keyId: Number(keyId), base64: b64(spki) }],
  };
}

const MESSAGE =
  "ad_network=5450213213286189855&ad_unit=1234567890&custom_data=paint_calculator%7Chash-1%7Cnonce-1" +
  "&reward_amount=1&reward_item=unlock&timestamp=1766793600000&transaction_id=abc123&user_id=0b1c2d3e-0000-4000-8000-000000000001";

describe("AdMob server-side verification", () => {
  it("accepts a callback signed by Google's key and reads the reward", async () => {
    const { query, keys } = await signedQuery(MESSAGE);
    const r = await verifyAdMobCallback(query, keys);
    expect(r).toEqual({
      ok: true,
      claim: {
        transactionId: "abc123",
        adUnit: "1234567890",
        userId: "0b1c2d3e-0000-4000-8000-000000000001",
        customData: "paint_calculator|hash-1|nonce-1",
        rewardAmount: 1,
        timestamp: 1766793600000,
      },
    });
  });

  it("rejects a callback whose parameters were changed after signing", async () => {
    const { query, keys } = await signedQuery(MESSAGE);
    const forged = query.replace("hash-1", "hash-2");
    expect(await verifyAdMobCallback(forged, keys)).toEqual({ ok: false, error: "bad signature" });
  });

  it("rejects an unknown key, a missing signature and a garbage signature", async () => {
    const { query, keys } = await signedQuery(MESSAGE);
    expect(await verifyAdMobCallback(query.replace(/key_id=\d+/, "key_id=1"), keys)).toMatchObject({ error: "unknown key_id" });
    expect(await verifyAdMobCallback(`?${MESSAGE}`, keys)).toMatchObject({ error: "missing signature" });
    expect(await verifyAdMobCallback(`?${MESSAGE}&signature=AAAA&key_id=3335741209`, keys)).toMatchObject({ error: "bad signature" });
  });

  it("converts DER signatures with leading zero padding", () => {
    const raw = new Uint8Array(64).fill(0x7f);
    raw[0] = 0x80; // forces a 0x00 pad byte in DER
    expect(derToRawSignature(rawToDer(raw))).toEqual(raw);
  });

  it("reads the app's custom data and refuses malformed values", () => {
    expect(parseRewardCustomData("tool|hash|nonce")).toEqual({ toolKey: "tool", clientHash: "hash", nonce: "nonce" });
    expect(parseRewardCustomData("tool|hash")).toBeNull();
    expect(parseRewardCustomData("tool||nonce")).toBeNull();
  });

  it("unlocks until the end of the UTC day", () => {
    expect(endOfUtcDay(new Date("2026-12-27T08:00:00Z"))).toBe("2026-12-27T23:59:59.999Z");
  });
});
