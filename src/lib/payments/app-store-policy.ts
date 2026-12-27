/**
 * Store payment rules for the FRELUX store app.
 *
 * Inside the app installed from Google Play or the Apple App Store, digital
 * goods may only be sold through the store's own billing. So in the store
 * app (`isNativeApp()`):
 *  - plans (Basic, Pro, Premium) are bought through Google Play Billing /
 *    Apple In-App Purchase (src/lib/payments/store-billing.ts);
 *  - every other digital checkout (Project Pass, print credits, API plans,
 *    crypto, listing promotion) does not start at all: no Paystack,
 *    Flutterwave, BTCPay or NOWPayments page opens.
 *
 * The website, including a home-screen install of it, is not a store app and
 * keeps Paystack and Flutterwave. Physical goods and real-world services
 * (marketplace orders, escrow for construction work) keep their checkouts
 * everywhere.
 *
 * The messages deliberately do not point at the website's checkout: both
 * stores forbid steering app users to an outside payment.
 */
import { getNativePlatform, storeName } from "@/lib/native/platform";

export const APP_PURCHASE_UNAVAILABLE =
  "This purchase isn't available in the FRELUX app. Everything you've already unlocked keeps working here.";

/** True when a web (Paystack / Flutterwave / crypto) checkout may start. */
export function digitalCheckoutAllowed(): boolean {
  return getNativePlatform() === null;
}

/** null when the web checkout may start; otherwise the message to show. */
export function digitalCheckoutBlock(): string | null {
  return digitalCheckoutAllowed() ? null : APP_PURCHASE_UNAVAILABLE;
}

/** Note shown on Pricing inside the store app. */
export function storeBillingNote(): string | null {
  const platform = getNativePlatform();
  if (!platform) return null;
  return `Plans in the app are billed through ${storeName(platform)}. Manage or cancel any time in your ${
    platform === "android" ? "Google Play" : "App Store"
  } subscriptions.`;
}
