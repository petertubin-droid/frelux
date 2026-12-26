# Google Pay at checkout

FRELUX offers Google Pay as a payment option on the Pricing page, alongside
the gateway choices. This note says what the code does, what the merchant has
to switch on, and what this setup deliberately cannot do.

## How it works

1. `src/lib/payments/google-pay.ts` decides whether the option can be offered
   for the charge in front of the buyer:
   - **gateway** — Paystack or Flutterwave. The crypto rails (NOWPayments,
     BTCPay) have no wallet to draw, so the option is hidden there.
   - **currency** — must be one the currency registry can settle on a card.
   - **secure page** — Google Pay refuses plain http.
2. The buyer turns the option on. Only then does the site load Google's script
   (`https://pay.google.com/gp/p/js/pay.js`) and ask
   `PaymentsClient.isReadyToPay` whether this browser and device can pay with
   Google Pay. A device that cannot is told so, and the card form opens
   instead; the page load of a visitor who never chooses the wallet fetches
   nothing from Google.
3. Checkout starts through the normal gateway with `wallet: "google_pay"` in
   the request. `supabase/functions/_shared/checkout-wallet.ts` maps that to
   - Paystack: `channels: ["card"]`
   - Flutterwave: `payment_options: "card"`

   which is the flow that carries the gateway's own Google Pay button. Without
   the wallet, the request sends no channel list at all, so each account keeps
   every channel it has enabled.

## What the merchant must switch on

The wallet button is drawn by the gateway's hosted page, not by FRELUX, so the
gateway account has to allow it:

- **Paystack** — Settings → Preferences → payment channels → enable **Google
  Pay**, and keep **Cards** enabled. Eligible buyers then see Google Pay inside
  the card flow.
- **Flutterwave** — Account settings → Google Pay, for the countries where
  Google Wallet is available.

With the setting off, nothing breaks: the card form still takes the payment.
That is why the option is safe to show to every buyer on a supported device.

## What this is not

It is not an in-page Google Pay sheet. An in-page sheet needs Google's Pay API
to accept the processor as a gateway (`gateway` in the tokenization spec), and
neither Paystack nor Flutterwave is on that list. Adding one would mean a new
processor integration (Stripe, Adyen, Checkout.com) with its own secret keys,
webhook, reconciliation and settlement currency, which is a project of its own
rather than a checkout option.

## Checking it by hand

1. Open `/pricing` on an https origin, signed in.
2. The "Pay with Google Pay" pill appears only for a card gateway. Choosing the
   crypto rail removes it.
3. Turn it on: on a device without Google Pay the toast says so and nothing
   changes; on a supported device the pill stays pressed.
4. Start a checkout. The gateway page opens on the card flow, with the Google
   Pay button if the merchant account has it enabled.

Tests: `src/lib/payments/google-pay.test.ts` (availability, environment,
device readiness), `supabase/functions/_shared/checkout-wallet.test.ts` (the
channel mapping).
