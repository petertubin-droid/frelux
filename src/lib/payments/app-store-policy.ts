/**
 * Google Play's payments policy for the Android app.
 *
 * Inside an app installed from Google Play, digital goods (plans, ad-free,
 * Project Pass, print credits, API plans, listing promotion) may only be sold
 * through Google Play Billing. FRELUX has not integrated Play Billing, so in
 * the installed app those checkouts do not start at all: no Paystack,
 * Flutterwave, BTCPay or NOWPayments page opens. The web site is unchanged.
 *
 * Physical goods and real-world services (marketplace orders, escrow for
 * construction work) are outside that rule and keep their checkouts.
 *
 * The message deliberately does not point at the web site's checkout: Play
 * also forbids steering app users to an outside payment.
 */
import { isInstalledApp } from "@/lib/app-mode";

export const APP_PURCHASE_UNAVAILABLE =
  "Purchases aren't available in the FRELUX Android app. Everything you've already unlocked keeps working here.";

/** True when a digital-goods checkout may start in this session. */
export function digitalCheckoutAllowed(): boolean {
  return !isInstalledApp();
}

/** null when the checkout may start; otherwise the message to show. */
export function digitalCheckoutBlock(): string | null {
  return digitalCheckoutAllowed() ? null : APP_PURCHASE_UNAVAILABLE;
}
