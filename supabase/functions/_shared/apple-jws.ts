// =========================================================
// Apple signed-data (JWS) verification for App Store transactions.
//
// Apple signs every transaction it returns with an x5c chain ending in
// Apple Root CA - G3. Before anything here trusts a transaction we check:
// - the chain is three certificates, each signed by the next, the root's
//   SHA-256 fingerprint is Apple Root CA - G3 (pinned below), the middle one
//   is a CA carrying Apple's WWDR intermediate marker and the leaf carries
//   Apple's App Store receipt-signing marker;
// - every certificate was valid when Apple signed the data (signedDate), the
//   same effective-date rule Apple's own server library uses;
// - the ES256 signature over header.payload matches the leaf key.
// Any failure answers null, which the purchase check treats as "not valid".
// =========================================================
import { X509Certificate, createPublicKey, verify } from "node:crypto";

/** SHA-256 of https://www.apple.com/certificateauthority/AppleRootCA-G3.cer */
export const APPLE_ROOT_CA_G3_SHA256 =
  "63:34:3A:BF:B8:9A:6A:03:EB:B5:7E:9B:3F:5F:A7:BE:7C:4F:5C:75:6F:30:17:B3:A8:C4:88:C3:65:3E:91:79";

// DER of the OIDs 1.2.840.113635.100.6.11.1 (leaf) and 1.2.840.113635.100.6.2.1 (intermediate).
const LEAF_OID = [0x06, 0x0a, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x63, 0x64, 0x06, 0x0b, 0x01];
const INTERMEDIATE_OID = [0x06, 0x0a, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x63, 0x64, 0x06, 0x02, 0x01];

function b64urlBytes(part: string): Uint8Array {
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

function hasOid(der: Uint8Array, oid: number[]): boolean {
  outer: for (let i = 0; i + oid.length <= der.length; i++) {
    for (let j = 0; j < oid.length; j++) if (der[i + j] !== oid[j]) continue outer;
    return true;
  }
  return false;
}

function validAt(cert: X509Certificate, at: number): boolean {
  return Date.parse(cert.validFrom) <= at && at <= Date.parse(cert.validTo);
}

export interface AppleJwsOptions {
  /** Pinned root fingerprint; tests pass their own throwaway root. */
  rootSha256?: string;
}

export function verifyAppleJws<T extends { signedDate?: number }>(
  jws: string,
  options: AppleJwsOptions = {},
): T | null {
  try {
    const parts = jws.split(".");
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    const header = JSON.parse(new TextDecoder().decode(b64urlBytes(parts[0]))) as {
      alg?: string;
      x5c?: string[];
    };
    if (header.alg !== "ES256" || !Array.isArray(header.x5c) || header.x5c.length !== 3) return null;

    const ders = header.x5c.map((c) => Uint8Array.from(atob(c), (ch) => ch.charCodeAt(0)));
    const [leaf, intermediate, root] = ders.map((d) => new X509Certificate(d));

    const pinned = (options.rootSha256 ?? APPLE_ROOT_CA_G3_SHA256).toUpperCase();
    if (root.fingerprint256.toUpperCase() !== pinned) return null;
    if (!intermediate.ca || leaf.ca) return null;
    if (!hasOid(ders[1], INTERMEDIATE_OID) || !hasOid(ders[0], LEAF_OID)) return null;
    if (!intermediate.verify(root.publicKey) || !leaf.verify(intermediate.publicKey)) return null;

    const ok = verify(
      "sha256",
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
      { key: createPublicKey(leaf.publicKey.export({ type: "spki", format: "pem" })), dsaEncoding: "ieee-p1363" },
      b64urlBytes(parts[2]),
    );
    if (!ok) return null;

    const payload = JSON.parse(new TextDecoder().decode(b64urlBytes(parts[1]))) as T;
    const at = typeof payload.signedDate === "number" ? payload.signedDate : Date.now();
    if (![leaf, intermediate, root].every((c) => validAt(c, at))) return null;
    return payload;
  } catch {
    return null;
  }
}
