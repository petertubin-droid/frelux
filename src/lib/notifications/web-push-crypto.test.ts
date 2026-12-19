/**
 * Web Push encryption, checked against the published RFC 8291 example.
 *
 * This is the test that was missing, and its absence hid a real defect: the
 * sender derived its keys the wrong way round and wrote a zero salt, so a push
 * service accepted every message and no browser could decrypt one. A wrong
 * derivation is invisible from the sending side, so the only honest check is
 * the vector the RFC itself publishes.
 *
 * RFC 8291 section 5, "Push Message Encryption Example":
 *   plaintext  "When I grow up, I want to be a watermelon"
 *   body       DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml
 *              mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTp
 *              K4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN
 */
import { describe, it, expect } from "vitest";
import {
  decryptWebPushPayload,
  deriveWebPushKeys,
  encryptWebPushPayload,
} from "../../../supabase/functions/_shared/web-push-crypto";

const RFC = {
  plaintext: "When I grow up, I want to be a watermelon",
  uaPublic:
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  uaPrivate: "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94",
  asPublic:
    "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  authSecret: "BTBZMqHH6r4Tts7J_aSIgg",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  body:
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
};

function bytes(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function toB64u(input: Uint8Array): string {
  let binary = "";
  for (const byte of input) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function rfcKeys(): Promise<CryptoKeyPair> {
  const publicBytes = bytes(RFC.asPublic);
  const jwk: JsonWebKey = {
    kty: "EC",
    crv: "P-256",
    d: RFC.asPrivate,
    x: toB64u(publicBytes.slice(1, 33)),
    y: toB64u(publicBytes.slice(33, 65)),
    ext: true,
  };
  const privateKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const publicKey = await crypto.subtle.importKey(
    "raw",
    publicBytes as unknown as BufferSource,
    { name: "ECDH", namedCurve: "P-256" },
    true,
    [],
  );
  return { privateKey, publicKey } as CryptoKeyPair;
}

describe("RFC 8291 example", () => {
  /**
   * The RFC publishes every intermediate value in Appendix A. Matching all five
   * is the proof that matters: if the derivation were wrong, the browser could
   * not decrypt and no notification would ever appear, while the push service
   * would still answer 200.
   */
  it("derives the exact intermediate values the RFC publishes", async () => {
    const keys = await deriveWebPushKeys(
      RFC.uaPublic,
      RFC.authSecret,
      bytes(RFC.salt),
      bytes(RFC.asPublic),
      (await rfcKeys()).privateKey,
    );
    expect(toB64u(keys.ecdhSecret)).toBe(
      "kyrL1jIIOHEzg3sM2ZWRHDRB62YACZhhSlknJ672kSs",
    );
    expect(toB64u(keys.ikm)).toBe(
      "S4lYMb_L0FxCeq0WhDx813KgSYqU26kOyzWUdsXYyrg",
    );
    expect(toB64u(keys.prk)).toBe(
      "09_eUZGrsvxChDCGRCdkLiDXrReGOEVeSCdCcPBSJSc",
    );
    expect(toB64u(keys.cek)).toBe("oIhVW04MRdy2XN9CiKLxTg");
    expect(toB64u(keys.nonce)).toBe("4h_95klXJ5E_qnoN");
  });

  it("reproduces the full RFC 8291 Appendix A body byte for byte (header + ciphertext + GCM tag)", async () => {
    const result = await encryptWebPushPayload(
      RFC.plaintext,
      RFC.uaPublic,
      RFC.authSecret,
      { salt: bytes(RFC.salt), serverKeys: (await rfcKeys()) as unknown as CryptoKeyPair },
    );
    const expectedHeader = bytes(
      "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
    );
    const expectedCiphertext = bytes(
      "8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ",
    );
    expect(result.body.length).toBe(expectedHeader.length + expectedCiphertext.length); // 145
    expect(result.body.slice(0, expectedHeader.length)).toEqual(expectedHeader);
    expect(result.body.slice(expectedHeader.length)).toEqual(expectedCiphertext);
  });

  it("round-trips: a subscriber can read what the sender wrote", async () => {
    const uaKeys = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"],
    );
    const uaPublic = toB64u(
      new Uint8Array(await crypto.subtle.exportKey("raw", uaKeys.publicKey)),
    );
    const auth = toB64u(crypto.getRandomValues(new Uint8Array(16)));
    const payload = JSON.stringify({
      title: "New message from Ada",
      body: "The tiles arrive Thursday",
      url: "/messages/abc",
    });
    const { body } = await encryptWebPushPayload(payload, uaPublic, auth);
    await expect(
      decryptWebPushPayload(body, uaPublic, auth, uaKeys.privateKey),
    ).resolves.toBe(payload);
  });

  it("uses a fresh salt every message, so two sends never share a key stream", async () => {
    const uaKeys = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"],
    );
    const uaPublic = toB64u(
      new Uint8Array(await crypto.subtle.exportKey("raw", uaKeys.publicKey)),
    );
    const auth = toB64u(crypto.getRandomValues(new Uint8Array(16)));
    const first = await encryptWebPushPayload("same text", uaPublic, auth);
    const second = await encryptWebPushPayload("same text", uaPublic, auth);
    expect(toB64u(first.salt)).not.toBe(toB64u(second.salt));
    expect(toB64u(first.body)).not.toBe(toB64u(second.body));
  });

  it("frames the header the way a push service expects", async () => {
    const uaKeys = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"],
    );
    const uaPublic = toB64u(
      new Uint8Array(await crypto.subtle.exportKey("raw", uaKeys.publicKey)),
    );
    const auth = toB64u(crypto.getRandomValues(new Uint8Array(16)));
    const { body, salt, serverPublicKey } = await encryptWebPushPayload("x", uaPublic, auth);
    expect(salt).toHaveLength(16);
    expect(Array.from(body.slice(0, 16))).toEqual(Array.from(salt));
    expect(new DataView(body.buffer).getUint32(16, false)).toBe(4096);
    expect(body[20]).toBe(65);
    expect(serverPublicKey[0]).toBe(4);
    expect(Array.from(body.slice(21, 86))).toEqual(Array.from(serverPublicKey));
  });
});
