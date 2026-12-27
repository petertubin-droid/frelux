// Behaviour tests: an App Store transaction is only trusted when Apple's
// signature and certificate chain check out.
import { createPrivateKey, sign, X509Certificate } from "node:crypto";
import { describe, expect, it } from "vitest";
import { APPLE_ROOT_CA_G3_SHA256, verifyAppleJws } from "./apple-jws.ts";
import { PKI } from "./testing/apple-test-pki.ts";

const der = (pem: string) => new X509Certificate(pem).raw.toString("base64");
const ROOT = new X509Certificate(PKI.rootPem).fingerprint256;
const b64u = (s: string | Buffer) => Buffer.from(s).toString("base64url");
const payload = { transactionId: "t1", productId: "pro_monthly", signedDate: Date.now() };

function jws(opts: { chain?: string[]; key?: string; body?: object; alg?: string } = {}) {
  const chain = opts.chain ?? [der(PKI.leafPem), der(PKI.interPem), der(PKI.rootPem)];
  const head = b64u(JSON.stringify({ alg: opts.alg ?? "ES256", x5c: chain }));
  const body = b64u(JSON.stringify(opts.body ?? payload));
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), {
    key: createPrivateKey(opts.key ?? PKI.leafKey),
    dsaEncoding: "ieee-p1363",
  });
  return `${head}.${body}.${b64u(sig)}`;
}

describe("Apple signed transaction check", () => {
  it("trusts a correctly signed transaction from the pinned root", () => {
    expect(verifyAppleJws(jws(), { rootSha256: ROOT })).toEqual(payload);
  });

  it("pins the real Apple Root CA - G3 by default, so a test root is refused", () => {
    expect(APPLE_ROOT_CA_G3_SHA256).toMatch(/^63:34:3A:BF/);
    expect(verifyAppleJws(jws())).toBeNull();
  });

  it("refuses an edited payload (signature no longer matches)", () => {
    const [h, , s] = jws().split(".");
    const forged = b64u(JSON.stringify({ ...payload, productId: "pro_yearly" }));
    expect(verifyAppleJws(`${h}.${forged}.${s}`, { rootSha256: ROOT })).toBeNull();
  });

  it("refuses data signed by a key that is not the leaf certificate's", () => {
    expect(verifyAppleJws(jws({ key: PKI.rogueKey }), { rootSha256: ROOT })).toBeNull();
  });

  it("refuses a self-made leaf that the intermediate never issued", () => {
    const chain = [der(PKI.roguePem), der(PKI.interPem), der(PKI.rootPem)];
    expect(verifyAppleJws(jws({ chain, key: PKI.rogueKey }), { rootSha256: ROOT })).toBeNull();
  });

  it("refuses a leaf without Apple's receipt-signing marker", () => {
    const chain = [der(PKI.leafnooidPem), der(PKI.interPem), der(PKI.rootPem)];
    expect(verifyAppleJws(jws({ chain }), { rootSha256: ROOT })).toBeNull();
  });

  it("refuses a short chain, a wrong algorithm and garbage", () => {
    expect(verifyAppleJws(jws({ chain: [der(PKI.leafPem), der(PKI.rootPem)] }), { rootSha256: ROOT })).toBeNull();
    expect(verifyAppleJws(jws({ alg: "none" }), { rootSha256: ROOT })).toBeNull();
    expect(verifyAppleJws("a.b.c", { rootSha256: ROOT })).toBeNull();
    expect(verifyAppleJws("", { rootSha256: ROOT })).toBeNull();
  });

  it("refuses data signed outside the certificates' validity", () => {
    const old = { ...payload, signedDate: Date.parse("2001-01-01T00:00:00Z") };
    expect(verifyAppleJws(jws({ body: old }), { rootSha256: ROOT })).toBeNull();
  });
});
