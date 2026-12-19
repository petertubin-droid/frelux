// =========================================================
// FRELUX: Web Push payload encryption (RFC 8291, aes128gcm)
//
// This is the half of Web Push that decides whether a notification is readable
// at all. A push service accepts anything signed and well framed, so a wrong
// derivation looks like a success on the server and shows nothing on the phone:
// the browser's service worker receives a body it cannot decrypt and drops it.
//
// Derivation, exactly as RFC 8291 sections 3.3-3.4 and Appendix A require:
//
//   ecdh_secret = ECDH(as_private, ua_public)                        (32 bytes)
//   IKM         = HKDF(salt=auth_secret, ikm=ecdh_secret,
//                      info="WebPush: info" 0x00 ua_public as_public, 32)
//   PRK         = HKDF-Extract(salt=salt, ikm=IKM)                   (32 bytes)
//   CEK         = HKDF-Expand(PRK, "Content-Encoding: aes128gcm" 0x00, 16)
//   NONCE       = HKDF-Expand(PRK, "Content-Encoding: nonce" 0x00, 12)
//
// The 0x01 record counter that HKDF-Expand appends is added by the expand step,
// not by the info string; putting it in both is the mistake that shifts every
// byte of ciphertext.
//
// Body: salt(16) || rs(4, big endian) || idlen(1 = 65) || as_public(65) ||
//       AES-128-GCM(CEK, NONCE, header as AAD, plaintext || 0x02)
//
// The salt is random per message. A constant salt reuses the key stream across
// messages, which is the one mistake that turns confidentiality into nothing.
// =========================================================

const RECORD_SIZE = 4096;
const encoder = new TextEncoder();

export interface EncryptOptions {
  /** Override the message salt (16 bytes). Tests use the RFC vector. */
  salt?: Uint8Array;
  /** Override the application server key pair, as the RFC vector does. */
  serverKeys?: CryptoKeyPair;
}

export interface EncryptResult {
  body: Uint8Array;
  salt: Uint8Array;
  serverPublicKey: Uint8Array;
}

export interface WebPushKeys {
  ecdhSecret: Uint8Array;
  ikm: Uint8Array;
  prk: Uint8Array;
  cek: Uint8Array;
  nonce: Uint8Array;
}

function b64uToBytes(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const withPadding = padded + "=".repeat((4 - (padded.length % 4)) % 4);
  const binary = atob(withPadding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** HKDF-Extract: HMAC-SHA256(salt, ikm). */
async function hkdfExtract(salt: Uint8Array, ikm: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    (salt.length ? salt : new Uint8Array(32)) as unknown as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, ikm as unknown as BufferSource));
}

/** HKDF-Expand: T(n) = HMAC(prk, T(n-1) || info || n), truncated. */
async function hkdfExpand(
  prk: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", prk as unknown as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const out = new Uint8Array(length);
  let previous = new Uint8Array(0);
  let offset = 0;
  let counter = 1;
  while (offset < length) {
    const block = concat(previous, info, new Uint8Array([counter]));
    previous = new Uint8Array(await crypto.subtle.sign("HMAC", key, block as unknown as BufferSource));
    const take = Math.min(previous.length, length - offset);
    out.set(previous.slice(0, take), offset);
    offset += take;
    counter++;
  }
  return out;
}

/** One-shot HKDF, used for the IKM step where extract and expand both apply. */
async function hkdf(
  ikm: Uint8Array,
  salt: Uint8Array,
  info: Uint8Array,
  length: number,
): Promise<Uint8Array> {
  return hkdfExpand(await hkdfExtract(salt, ikm), info, length);
}

/**
 * The full derivation, exposed so it can be checked against the published
 * RFC 8291 intermediate values instead of only against itself.
 */
export async function deriveWebPushKeys(
  uaPublicKey: string,
  authSecret: string,
  salt: Uint8Array,
  serverPublicKey: Uint8Array,
  privateKey: CryptoKey,
  /**
   * The other side's public key for the ECDH step. A sender passes the
   * subscriber's key; a subscriber passes the sender's ephemeral key. The info
   * string always binds both, whichever direction the derivation runs.
   */
  peerPublicKey: Uint8Array = b64uToBytes(uaPublicKey),
): Promise<WebPushKeys> {
  const uaPublic = b64uToBytes(uaPublicKey);
  const auth = b64uToBytes(authSecret);

  const peerKey = await crypto.subtle.importKey("raw", peerPublicKey as unknown as BufferSource, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: peerKey } as unknown as EcdhKeyDeriveParams, privateKey, 256),
  );

  const ikm = await hkdf(
    ecdhSecret,
    auth,
    concat(encoder.encode("WebPush: info"), new Uint8Array([0]), uaPublic, serverPublicKey),
    32,
  );
  const prk = await hkdfExtract(salt, ikm);
  const cek = await hkdfExpand(
    prk,
    concat(encoder.encode("Content-Encoding: aes128gcm"), new Uint8Array([0])),
    16,
  );
  const nonce = await hkdfExpand(
    prk,
    concat(encoder.encode("Content-Encoding: nonce"), new Uint8Array([0])),
    12,
  );
  return { ecdhSecret, ikm, prk, cek, nonce };
}

/**
 * Encrypt a push payload for one subscription. `uaPublicKey` is the
 * subscription's p256dh and `authSecret` its auth, both base64url.
 */
export async function encryptWebPushPayload(
  payload: string,
  uaPublicKey: string,
  authSecret: string,
  options: EncryptOptions = {},
): Promise<EncryptResult> {
  const salt = options.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const serverKeys =
    options.serverKeys ??
    (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]));

  const serverPublicKey = new Uint8Array(await crypto.subtle.exportKey("raw", serverKeys.publicKey));
  const { cek, nonce } = await deriveWebPushKeys(
    uaPublicKey,
    authSecret,
    salt,
    serverPublicKey,
    serverKeys.privateKey,
  );

  const header = new Uint8Array(16 + 4 + 1 + serverPublicKey.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE, false);
  header[20] = serverPublicKey.length;
  header.set(serverPublicKey, 21);

  const padded = concat(encoder.encode(payload), new Uint8Array([2]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce as unknown as BufferSource, additionalData: header as unknown as BufferSource },
      await crypto.subtle.importKey("raw", cek as unknown as BufferSource, { name: "AES-GCM" }, false, ["encrypt"]),
      padded as unknown as BufferSource,
    ),
  );

  return { body: concat(header, ciphertext), salt, serverPublicKey };
}

/**
 * Decrypt a payload the way a browser does, so a body can be proven readable
 * before anyone claims a notification was delivered.
 */
export async function decryptWebPushPayload(
  body: Uint8Array,
  uaPublicKey: string,
  authSecret: string,
  uaPrivateKey: CryptoKey,
): Promise<string> {
  const salt = body.slice(0, 16);
  const idlen = body[20];
  const serverPublicKey = body.slice(21, 21 + idlen);
  const header = body.slice(0, 21 + idlen);
  const ciphertext = body.slice(21 + idlen);

  const { cek, nonce } = await deriveWebPushKeys(
    uaPublicKey,
    authSecret,
    salt,
    serverPublicKey,
    uaPrivateKey,
    serverPublicKey,
  );

  const plaintext = new Uint8Array(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: nonce as unknown as BufferSource, additionalData: header as unknown as BufferSource },
      await crypto.subtle.importKey("raw", cek as unknown as BufferSource, { name: "AES-GCM" }, false, ["decrypt"]),
      ciphertext,
    ),
  );

  let end = plaintext.length;
  while (end > 0 && plaintext[end - 1] === 0) end--;
  if (end > 0 && plaintext[end - 1] === 2) end--;
  return new TextDecoder().decode(plaintext.slice(0, end));
}
