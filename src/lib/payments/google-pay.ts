// =========================================================
// Google Pay at checkout
//
// FRELUX collects card money through hosted checkouts (Paystack, Flutterwave).
// Both gateways draw their own Google Pay button inside the card flow, so the
// site's part is to offer Google Pay where it can actually work and to start
// the checkout in card mode when the buyer chooses it:
//
//   * gateway — only the two card gateways can show a Google Pay button; the
//     crypto rails (NOWPayments, BTCPay) have no wallet to draw.
//   * currency — the charge must be one the registry settles on a card.
//   * device — Google Pay needs a secure page and a browser/device Google Pay
//     supports, which is exactly what PaymentsClient.isReadyToPay reports.
//     Nothing is fetched until a checkout surface asks.
//
// The merchant side is a switch on the gateway account (Paystack: Settings →
// Preferences → payment channels → Google Pay, with Cards on; Flutterwave:
// account settings → Google Pay). With it off, the hosted page shows the card
// form alone and a buyer can still pay — so this is an option, never a wall.
//
// The option is an entry point, not an in-page wallet sheet: an in-page Google
// Pay sheet needs a processor Google's Pay API lists as a gateway, and neither
// Paystack nor Flutterwave is one. See docs/GOOGLE-PAY.md.
// =========================================================
import { CURRENCY_REGISTRY } from "@studio-shared/currency-registry";

/** The wallet a buyer can ask for instead of typing a card. */
export type WalletPaymentMethod = "google_pay";

/** Gateways whose hosted checkout draws a Google Pay button. */
export const GOOGLE_PAY_GATEWAYS = ["paystack", "flutterwave"] as const;

export type GooglePayGateway = (typeof GOOGLE_PAY_GATEWAYS)[number];

export type GooglePayBlockedReason = "gateway" | "currency" | "insecure";

export interface GooglePayAvailability {
  available: boolean;
  /** Why it is not offered. Absent when available. */
  reason?: GooglePayBlockedReason;
}

/**
 * Currencies a card charge can settle in: the registry's card rails, in code
 * order. A currency outside this list cannot be charged at all, so it cannot
 * be charged with Google Pay either.
 */
export function googlePayCurrencies(): string[] {
  return Object.entries(CURRENCY_REGISTRY)
    .filter(([, rules]) => rules.rails.length > 0)
    .map(([code]) => code);
}

export function isGooglePayGateway(
  gateway: unknown,
): gateway is GooglePayGateway {
  return (GOOGLE_PAY_GATEWAYS as readonly unknown[]).includes(gateway);
}

/**
 * Whether Google Pay can be offered for this charge. Pure: the device check
 * (isGooglePayReadyOnDevice) is separate because it touches the network.
 */
export function googlePayAvailability(input: {
  gateway: unknown;
  currency?: string | null;
  /** window.isSecureContext — Google Pay refuses a plain-http page. */
  secure: boolean;
}): GooglePayAvailability {
  if (!isGooglePayGateway(input.gateway)) {
    return { available: false, reason: "gateway" };
  }
  if (!input.secure) return { available: false, reason: "insecure" };
  const code = String(input.currency ?? "")
    .trim()
    .toUpperCase();
  if (!code || !googlePayCurrencies().includes(code)) {
    return { available: false, reason: "currency" };
  }
  return { available: true };
}

/** The wallet as the checkout edge functions expect it. */
export function walletCheckoutParam(
  wallet: WalletPaymentMethod | null | undefined,
): WalletPaymentMethod | null {
  return wallet === "google_pay" ? wallet : null;
}

// ---------------------------------------------------------
// Device readiness (Google Pay API)
// ---------------------------------------------------------

export const GOOGLE_PAY_SCRIPT_URL = "https://pay.google.com/gp/p/js/pay.js";

/** Google Pay asks for TEST on localhost and PRODUCTION everywhere else. */
export function googlePayEnvironment(
  hostname?: string | null,
): "TEST" | "PRODUCTION" {
  const host = String(hostname ?? "").toLowerCase();
  if (!host) return "PRODUCTION";
  if (host === "localhost" || host.startsWith("127.") || host.endsWith(".local"))
    return "TEST";
  return "PRODUCTION";
}

/** The CARD method only: the wallet this checkout is about. */
export function googlePayRequest() {
  return {
    apiVersion: 2,
    apiVersionMinor: 0,
    allowedPaymentMethods: [
      {
        type: "CARD",
        parameters: {
          allowedAuthMethods: ["PAN_ONLY", "CRYPTOGRAM_3DS"],
          allowedCardNetworks: [
            "VISA",
            "MASTERCARD",
            "AMEX",
            "DISCOVER",
            "JCB",
            "MAESTRO",
          ],
        },
      },
    ],
  };
}

interface PaymentsClientLike {
  isReadyToPay: (
    request: unknown,
  ) => Promise<{ result?: boolean } | null | undefined>;
}

interface GooglePayWindow {
  isSecureContext?: boolean;
  location?: { hostname?: string };
  google?: {
    payments?: {
      api?: {
        PaymentsClient?: new (options: {
          environment: string;
        }) => PaymentsClientLike;
      };
    };
  };
}

let scriptPromise: Promise<void> | null = null;

function loadGooglePayScript(doc: Document): Promise<void> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const el = doc.createElement("script");
    el.src = GOOGLE_PAY_SCRIPT_URL;
    el.async = true;
    el.addEventListener("load", () => resolve());
    el.addEventListener("error", () => {
      // Forget the failure so a later attempt can retry; a blocked script must
      // not poison the option for the rest of the session.
      scriptPromise = null;
      reject(new Error("Google Pay script could not load"));
    });
    doc.head.appendChild(el);
  });
  return scriptPromise;
}

/**
 * True when this browser and device can show Google Pay. Any failure — no
 * window, plain http, a blocked script, an old browser — answers false, so the
 * option is simply not offered instead of leading to a dead end.
 */
export async function isGooglePayReadyOnDevice(
  options: {
    win?: GooglePayWindow | null;
    doc?: Document | null;
    load?: (doc: Document) => Promise<void>;
  } = {},
): Promise<boolean> {
  // `undefined` means "use the real browser"; an explicit null means there is
  // none, which `??` would quietly turn back into the global.
  const win =
    options.win === undefined
      ? typeof window === "undefined"
        ? null
        : (window as GooglePayWindow)
      : options.win;
  const doc =
    options.doc === undefined
      ? typeof document === "undefined"
        ? null
        : document
      : options.doc;
  if (!win || !doc) return false;
  if (win.isSecureContext === false) return false;

  const api = () => win.google?.payments?.api?.PaymentsClient;
  try {
    if (!api()) await (options.load ?? loadGooglePayScript)(doc);
    const PaymentsClient = api();
    if (!PaymentsClient) return false;
    const client = new PaymentsClient({
      environment: googlePayEnvironment(win.location?.hostname),
    });
    const ready = await client.isReadyToPay(googlePayRequest());
    return ready?.result === true;
  } catch {
    return false;
  }
}
