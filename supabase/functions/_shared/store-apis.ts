// =========================================================
// Google Play Developer API and App Store Server API clients, used by
// store-purchase-verify. Secrets (set with `supabase secrets set`):
//   GOOGLE_PLAY_SERVICE_ACCOUNT_JSON  service account with "View financial
//                                     data" + "Manage orders" in Play Console
//   ANDROID_PACKAGE_NAME              e.g. com.freluxtools.app
//   APPLE_IAP_KEY_ID, APPLE_IAP_ISSUER_ID, APPLE_IAP_PRIVATE_KEY (.p8 text)
//   APPLE_BUNDLE_ID                   e.g. com.freluxtools.app
// =========================================================
import { verifyAppleJws } from "./apple-jws.ts";
import { type AppleTransactionPayload, type GoogleSubscriptionV2 } from "./store-purchase-rules.ts";

const enc = new TextEncoder();
const b64url = (bytes: Uint8Array | string) =>
  btoa(typeof bytes === "string" ? bytes : String.fromCharCode(...bytes))
    .replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

function pemToDer(pem: string): ArrayBuffer {
  const body = pem.replace(/-----[^-]+-----/g, "").replace(/\\n/g, "").replace(/\s+/g, "");
  return Uint8Array.from(atob(body), (c) => c.charCodeAt(0)).buffer;
}

async function signJwt(
  header: Record<string, unknown>,
  claims: Record<string, unknown>,
  pem: string,
  alg: "RS256" | "ES256",
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToDer(pem),
    alg === "RS256" ? { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" } : { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const sig = await crypto.subtle.sign(
    alg === "RS256" ? "RSASSA-PKCS1-v1_5" : { name: "ECDSA", hash: "SHA-256" },
    key,
    enc.encode(input),
  );
  return `${input}.${b64url(new Uint8Array(sig))}`;
}

export class StoreConfigError extends Error {}

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new StoreConfigError(`${name} is not set`);
  return v;
}

async function googleAccessToken(): Promise<string> {
  const sa = JSON.parse(env("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON")) as { client_email: string; private_key: string };
  const now = Math.floor(Date.now() / 1000);
  const assertion = await signJwt(
    { alg: "RS256", typ: "JWT" },
    {
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    },
    sa.private_key,
    "RS256",
  );
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const body = await res.json();
  if (!res.ok || !body.access_token) throw new Error("Google sign-in for Play verification failed");
  return body.access_token as string;
}

const PLAY = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications";

export async function fetchGoogleSubscription(purchaseToken: string): Promise<GoogleSubscriptionV2 | null> {
  const token = await googleAccessToken();
  const res = await fetch(
    `${PLAY}/${env("ANDROID_PACKAGE_NAME")}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (res.status === 404 || res.status === 410 || res.status === 400) return null;
  if (!res.ok) throw new Error(`Google Play answered ${res.status}`);
  return (await res.json()) as GoogleSubscriptionV2;
}

export async function acknowledgeGoogleSubscription(productId: string, purchaseToken: string): Promise<void> {
  const token = await googleAccessToken();
  await fetch(
    `${PLAY}/${env("ANDROID_PACKAGE_NAME")}/purchases/subscriptions/${productId}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`,
    { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: "{}" },
  );
}

export function appleBundleId(): string {
  return env("APPLE_BUNDLE_ID");
}

export async function fetchAppleTransaction(transactionId: string): Promise<AppleTransactionPayload | null> {
  const now = Math.floor(Date.now() / 1000);
  const jwt = await signJwt(
    { alg: "ES256", kid: env("APPLE_IAP_KEY_ID"), typ: "JWT" },
    { iss: env("APPLE_IAP_ISSUER_ID"), iat: now, exp: now + 1800, aud: "appstoreconnect-v1", bid: appleBundleId() },
    env("APPLE_IAP_PRIVATE_KEY"),
    "ES256",
  );
  // Production first; TestFlight and review purchases live in the sandbox.
  for (const host of ["api.storekit.itunes.apple.com", "api.storekit-sandbox.itunes.apple.com"]) {
    const res = await fetch(`https://${host}/inApps/v1/transactions/${encodeURIComponent(transactionId)}`, {
      headers: { Authorization: `Bearer ${jwt}` },
    });
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`App Store answered ${res.status}`);
    const { signedTransactionInfo } = (await res.json()) as { signedTransactionInfo?: string };
    // Trusted only when Apple's signature and certificate chain check out.
    return signedTransactionInfo ? verifyAppleJws<AppleTransactionPayload>(signedTransactionInfo) : null;
  }
  return null;
}
