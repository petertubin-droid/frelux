// =========================================================
// AdMob rewarded-ad server-side verification (SSV).
// https://developers.google.com/admob/android/ssv
//
// AdMob calls our callback URL with a GET query whose last two parameters
// are `signature` and `key_id`. The signed message is the raw query string
// up to (not including) "&signature=". The signature is a base64url DER
// ECDSA P-256/SHA-256 signature by one of Google's published keys.
// Pure apart from the injected key loader, so vitest covers it.
// =========================================================

export const ADMOB_KEYS_URL = "https://www.gstatic.com/admob/reward/verifier-keys.json";

export interface AdMobVerifierKey {
  keyId: number | string;
  /** Base64 DER SubjectPublicKeyInfo. */
  base64: string;
}

export type AdMobRewardClaim = {
  transactionId: string;
  adUnit: string;
  userId: string | null;
  customData: string;
  rewardAmount: number;
  timestamp: number;
};

const fromB64 = (s: string) => {
  const b = s.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(b.padEnd(Math.ceil(b.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
};

/** DER ECDSA signature → the raw r||s form WebCrypto verifies. */
export function derToRawSignature(der: Uint8Array, size = 32): Uint8Array {
  if (der[0] !== 0x30) throw new Error("not a DER signature");
  let i = 2;
  if (der[1] & 0x80) i = 2 + (der[1] & 0x7f);
  const out = new Uint8Array(size * 2);
  for (let part = 0; part < 2; part++) {
    if (der[i] !== 0x02) throw new Error("bad DER integer");
    const len = der[i + 1];
    let int = der.subarray(i + 2, i + 2 + len);
    while (int.length > size && int[0] === 0) int = int.subarray(1);
    if (int.length > size) throw new Error("bad DER integer length");
    out.set(int, part * size + (size - int.length));
    i += 2 + len;
  }
  return out;
}

export async function verifyAdMobCallback(
  rawQuery: string,
  loadKeys: () => Promise<AdMobVerifierKey[]>,
): Promise<{ ok: true; claim: AdMobRewardClaim } | { ok: false; error: string }> {
  const query = rawQuery.replace(/^\?/, "");
  const cut = query.indexOf("&signature=");
  if (cut < 0) return { ok: false, error: "missing signature" };
  const message = query.slice(0, cut);
  const tail = new URLSearchParams(query.slice(cut + 1));
  const signature = tail.get("signature");
  const keyId = tail.get("key_id");
  if (!signature || !keyId) return { ok: false, error: "missing signature or key_id" };

  const key = (await loadKeys()).find((k) => String(k.keyId) === keyId);
  if (!key) return { ok: false, error: "unknown key_id" };

  let valid = false;
  try {
    const pub = await crypto.subtle.importKey(
      "spki",
      fromB64(key.base64),
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    valid = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pub,
      derToRawSignature(fromB64(signature)),
      new TextEncoder().encode(message),
    );
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, error: "bad signature" };

  const p = new URLSearchParams(message);
  const transactionId = p.get("transaction_id");
  if (!transactionId) return { ok: false, error: "missing transaction_id" };
  return {
    ok: true,
    claim: {
      transactionId,
      adUnit: p.get("ad_unit") ?? "",
      userId: p.get("user_id"),
      customData: p.get("custom_data") ?? "",
      rewardAmount: Number(p.get("reward_amount") ?? 0),
      timestamp: Number(p.get("timestamp") ?? 0),
    },
  };
}

/** custom_data the app sends: "<toolKey>|<clientHash>|<nonce>". */
export function parseRewardCustomData(
  data: string,
): { toolKey: string; clientHash: string; nonce: string } | null {
  const parts = data.split("|");
  if (parts.length !== 3 || parts.some((x) => !x.trim() || x.length > 200)) return null;
  const [toolKey, clientHash, nonce] = parts;
  return { toolKey, clientHash, nonce };
}

/** Unlocks last until the end of the UTC day, like every other provider. */
export function endOfUtcDay(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999)).toISOString();
}
