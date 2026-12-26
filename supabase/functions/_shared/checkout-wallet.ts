// =========================================================
// Wallet choice → hosted checkout options
//
// The Pricing page lets a buyer ask for Google Pay. Neither Paystack nor
// Flutterwave has an in-page wallet API for us to call: the wallet button is
// drawn by the gateway's own hosted page, inside the card flow. So the server's
// whole job is to narrow the page to that flow when the buyer asked for it —
// otherwise every channel the account has enabled stays on offer.
//
// The merchant side must also enable Google Pay on the gateway account
// (Paystack: Settings → Preferences → payment channels → Google Pay, with
// Cards on). If it is off, the card form still works, so a wrong guess here
// costs nothing.
// =========================================================

/** The only wallet the site offers today. */
export type WalletPaymentMethod = "google_pay";

/** Anything else — junk, an unknown wallet, a missing field — means "none". */
export function parseWallet(value: unknown): WalletPaymentMethod | null {
  return value === "google_pay" ? "google_pay" : null;
}

/**
 * Paystack's `channels` for this request: card only for Google Pay (the wallet
 * lives there), and null when the body should carry no `channels` at all so the
 * account's own channel settings decide.
 */
export function paystackChannels(
  wallet: WalletPaymentMethod | null,
): string[] | null {
  return wallet === "google_pay" ? ["card"] : null;
}

/** Flutterwave's `payment_options` for this request. */
export function flutterwavePaymentOptions(
  wallet: WalletPaymentMethod | null,
): string {
  return wallet === "google_pay" ? "card" : "card,banktransfer,ussd";
}
