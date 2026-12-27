# Android app (Google Play) handoff

> **Dec 2026 update: the store app is now a Capacitor native app** (Google
> Play and Apple App Store), not a TWA. See "Native store app" right below;
> it supersedes the TWA-specific notes further down (assetlinks, Digital
> Goods API, "no ads in the app"). The website is unchanged: Paystack and
> Flutterwave for payments, web ad networks for rewarded unlocks.

## Native store app (Capacitor 9)

| Area | Website | Store app |
| --- | --- | --- |
| Plans (Basic/Pro/Premium) | Paystack / Flutterwave | Google Play Billing (Android), Apple IAP (iOS) |
| Enterprise | Contact sales | Contact sales (link) |
| Project Pass, print, API, promotion | Paystack / Flutterwave | Blocked in app (website only) |
| Physical marketplace / escrow | Unchanged | Unchanged |
| Rewarded unlocks | Web ad providers | AdMob rewarded video |
| Display ads | AdSense etc. | None |

Detection: `src/lib/native/platform.ts` (`window.Capacitor`). Only the native
build switches billing; a home-screen install of the website stays on web
billing and stays ad-free.

### Code map
- `capacitor.config.ts` — bundles `dist/`; app ID from `CAPACITOR_APP_ID`
  (placeholder `com.freluxtools.app`). Scripts: `npm run cap:sync`,
  `cap:android`, `cap:ios`.
- Billing: `src/lib/payments/store-catalog.ts` (product IDs
  `frelux_{basic|pro|premium}_{monthly|yearly}`), `store-billing.ts`
  (cordova-plugin-purchase; finishes a transaction only after the server
  verified it), `app-store-policy.ts`, `src/pages/Pricing.tsx` (store buy +
  Restore purchases).
- Server: `supabase/functions/store-purchase-verify` +
  `_shared/store-purchase*.ts`, `_shared/store-apis.ts`. Google:
  `purchases.subscriptionsv2.get`, checks state/product/account/expiry,
  grants through `apply_subscription_purchase` (idempotent ledger), then
  acknowledges. Apple: App Store Server API (production, then sandbox),
  checks bundle/product/appAccountToken/expiry/revocation.
- AdMob: `src/lib/native/admob-rewarded.ts`,
  `src/components/rewarded/NativeRewardedGate.tsx`. UMP consent form + iOS
  ATT, then a rewarded ad with SSV custom data `toolKey|clientHash|nonce`.
  The unlock is written only by `verify-rewarded-ad` (GET = AdMob SSV
  callback, ECDSA-verified against Google's keys, replay-proof via unique
  `transaction_id`; POST = app polls for its nonce).
- Migration `20261227180000_store_billing_and_admob.sql`: provider CHECK adds
  `google_play`/`app_store`; new service-role-only `admob_reward_events`.
- `grant-rewarded-unlock` removed (was a refusal stub); its slot is used by
  `store-purchase-verify` (project is at the 100-function limit).

### Apple signature check
App Store transactions are trusted only after `_shared/apple-jws.ts` checks
Apple's ES256 signature, the three-certificate chain to the pinned Apple Root
CA - G3 (SHA-256 `63:34:3A:BF…91:79`), Apple's leaf/intermediate markers and
validity at `signedDate`. 8 tests with a throwaway test chain; also run once
under Deno. Not yet tried with a real sandbox purchase (needs the App Store
setup).

### Offline tests in CI
`e2e/offline-app.spec.ts` (6 tests) now runs in CI's E2E job as its own step
(`npm run test:offline`, service workers on). The normal E2E config skips it,
because it switches service workers off. All 6 passed locally against a
production build.

### Deploy status (2026-12-27, done with owner approval)
- Migration `20261227180000_store_billing_and_admob` applied to the live
  project and recorded in migration history (provider CHECK now includes
  `google_play`/`app_store`; `admob_reward_events` exists, RLS on, no
  policies, no anon access).
- `grant-rewarded-unlock` deleted; `store-purchase-verify` deployed (v1,
  JWT on); `verify-rewarded-ad` redeployed (v45, JWT off);
  `client-identity` redeployed (v19, JWT on). Smoke test: no-auth calls get
  401 / "Rejected", nothing boots with an error. Project still at 100 functions.
- Still owner-only: server secrets, store consoles, AdMob, native folders.

### Deploy steps (reference)
1. Apply the migration.
2. Deploy `store-purchase-verify` and `verify-rewarded-ad`
   (`verify_jwt = false` for the latter: AdMob calls it without a JWT).
   Delete the deployed `grant-rewarded-unlock`.
3. Set server secrets: `ANDROID_PACKAGE_NAME`,
   `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, `APPLE_BUNDLE_ID`, `APPLE_IAP_ISSUER_ID`,
   `APPLE_IAP_KEY_ID`, `APPLE_IAP_PRIVATE_KEY`, optional `ADMOB_REWARDED_AD_UNITS`
   (comma-separated ad unit IDs, recommended).
4. Build env: `CAPACITOR_APP_ID`, `VITE_ADMOB_REWARDED_ANDROID`,
   `VITE_ADMOB_REWARDED_IOS`. Release builds without ad units show
   "Rewarded videos aren't set up"; dev builds use Google test units.
5. Android: the `android/` project is now in the repo (Dec 27 2026) with the
   AdMob app ID, AD_ID permission, FRELUX icon/splash, CI versioning and
   optional release signing. iOS: `npx cap add ios` (not in the repo yet),
   then add the AdMob **app ID** to `Info.plist`
   (`GADApplicationIdentifier`, `NSUserTrackingUsageDescription`,
   SKAdNetwork IDs). (The BILLING permission comes with the purchase plugin.)

### Android AdMob IDs (Dec 27 2026)
- App ID: `ca-app-pub-4906239537212380~2242299038` → `AndroidManifest.xml`
  `<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="ca-app-pub-4906239537212380~2242299038"/>`
  inside `<application>` (missing it crashes the app at launch).
- Rewarded ad unit: `ca-app-pub-4906239537212380/4812622053` →
  build env `VITE_ADMOB_REWARDED_ANDROID` (also in `.env.example`).
- Live Supabase: secret `ADMOB_REWARDED_AD_UNITS=4812622053` set; deployed
  `verify-rewarded-ad` is the AdMob version (unsigned GET → 403, status POST
  → 202 PENDING); `admob_reward_events` exists with 0 rows.
- Still owner-only: set the SSV callback
  `https://nfgaaohweygwydoelxnf.supabase.co/functions/v1/verify-rewarded-ad`
  on the ad unit in AdMob and press "Verify URL"; iOS ad unit not created yet.

### Building the Android app (Dec 27 2026)
- Local: `npm run android:apk` (test APK) or `npm run android:bundle`
  (release .aab). Needs JDK 21 + Android SDK. Release signing reads
  `android/keystore.properties` (`storeFile`, `storePassword`, `keyAlias`,
  `keyPassword`); it and `*.jks` are git-ignored.
- GitHub: workflow **Android app** (`.github/workflows/android-app.yml`) runs on
  pushes touching `android/`, `capacitor.config.ts`, `src/lib/native/` or
  packages, on `android-v*` tags, and from Actions → Run workflow. It always
  uploads a test APK; with secrets `ANDROID_KEYSTORE_BASE64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` it
  also uploads a signed .aab for Play Console. versionCode = run number.
- Repo secret `VITE_SUPABASE_ANON_KEY` is set (public anon key) so the app
  talks to production; URL defaults to `nfgaaohweygwydoelxnf`.
- Package name is `com.freluxtools.app` in `android/app/build.gradle`; change
  it there and in `capacitor.config.ts` before the first Play upload if needed.
- After `cap add`/plugin changes run `npx cap sync android`; regenerated
  files (web assets, plugin lists) are git-ignored by `android/.gitignore`.

### Owner actions (store consoles)
- Play Console: create the app with the final package name, create the six
  subscription products with the IDs above, link a Google Cloud service
  account with "View financial data / Manage orders" and put its JSON in
  the secret.
- App Store Connect: same six products in one subscription group; create an
  In-App Purchase API key (issuer ID, key ID, .p8).
- AdMob: create Android + iOS apps and one rewarded ad unit each; set the
  SSV callback URL to `https://<project>.supabase.co/functions/v1/verify-rewarded-ad`.
- Fill the Data safety / privacy labels for AdMob (advertising ID).

### Known gaps / next
- Renewals and cancellations are re-checked only when the app buys or
  restores. Add Google RTDN (Pub/Sub) and App Store Server Notifications v2
  to extend/expire plans without the app being opened.
- Apple responses are trusted over the authenticated TLS API call; the JWS
  signature chain is not verified separately.
- `subscription_purchases` amounts use `subscription_plan_prices.price_minor`
  (fallback 1) because store prices are set in the consoles.
- No device test yet: needs a real Play/App Store test account.


Goal: ship freluxtools.com to Google Play as a Trusted Web Activity (TWA),
packaged with Bubblewrap or PWABuilder, without breaking the website.
Source of the checklist: the "Play Store & PWA Readiness" audit (2026-12-26).

## Status by audit item

| Audit item | Status | Where |
| --- | --- | --- |
| Web app manifest | Already live and valid at `/manifest.json` (served as `application/manifest+json`, linked in `<head>`). `start_url` now `/?source=app` so every launch is recognised as the app. | `public/manifest.json` |
| AdSense inside the app | **Done (batch 1).** Installed app = no ads of any kind. | see "App mode" below |
| Offline service worker + fallback page | **Done (batch 2).** | `public/sw-template.js`, `scripts/generate-sw.mjs`, `public/offline.html` |
| Account & data deletion URL | **Done (batch 3).** URL for the Data safety form: `https://freluxtools.com/data-request#delete-account` | `src/pages/legal/DataRequest.tsx`, `src/pages/Profile.tsx`, `src/pages/legal/PrivacyPolicy.tsx` |
| Google Play Billing (no Paystack/crypto checkout in the app) | **Done (batch 4)** as the "free companion" option: no digital checkout starts in the app. Play Billing itself not integrated. | `src/lib/payments/app-store-policy.ts` |
| Digital Asset Links (`/.well-known/assetlinks.json`) | **Generator ready.** Set `ANDROID_PACKAGE_NAME` and `ANDROID_SHA256_CERT_FINGERPRINTS` in the hosting build settings and redeploy; the build writes the file (and fails on a malformed fingerprint). Still needs the owner's values. | `scripts/generate-assetlinks.mjs`, `scripts/lib/assetlinks.mjs` |
| Cookie notice in the app | **Done.** No ads wording or advertising toggle in the installed app; advertising is never saved as allowed there. | `src/components/ui/CookieBanner.tsx` |
| Offline: calculators on first launch, notifications keep offline mode, cache limits, update notice | **Done (batch 5).** | see "Offline worker v7" below |
| Manifest screenshots (phone + tablet) | **Done (batch 5).** | `public/screenshots/`, `public/manifest.json` |
| Phone header clutter, NGN default currency | Follow-ups, not started | |

## App mode (batch 1)

`src/lib/app-mode.ts` → `isInstalledApp()` is true when any of these hold:
`?source=app` (manifest start_url), an `android-app://` referrer (TWA), a
standalone / fullscreen / minimal-ui display mode, iOS `navigator.standalone`,
or the `frelux_app_mode` **sessionStorage** flag from an earlier page this
session. sessionStorage on purpose: a TWA shares Chrome's storage, so a
localStorage flag would turn the user's normal Chrome tabs ad-free too.

`index.html` repeats the check inline before the AdSense loader: in the app it
sets `pauseAdRequests = 1`, `window.__FRELUX_APP_MODE__ = true` and
`<html data-app-mode="app">`, and skips the consent branch. The loader tag stays
in the served source so AdSense site verification is unaffected.

Wired into: `adsAllowedForViewer` (Monetag push worker, in-page push, Adsterra
direct link, house cross-promos), `firstBlockingGate` (new reason
`installed-app`, so Layout never unpauses/injects AdSense), `AdSlot` (resolves
to none, renders nothing), `RewardedFeatureGate` (watch-an-ad tools are simply
open in the app, since no ad can play there), and CSS in `src/index.css` that
hides any ad container under `html[data-app-mode]`.

Note: a home-screen install of the website from a browser also counts as the
app and so is ad-free. Accepted trade-off: simpler, and policy-safe.

Tests: `src/lib/app-mode.test.ts` (13); `src/lib/adsense-account.test.ts`
updated so the app-only pause is allowed but a browser tab / crawler is still
never paused before consent.

## Offline worker (batch 2)

The worker stays `/app-sw.js` (registered in `src/main.tsx`; `/sw.js` is the
ad network's push worker and is left alone). Changes:

- **No CDN.** `generate-sw.mjs` copies the Workbox runtime into
  `dist/workbox-v7.4.1/` and points the worker at it. Before, a blocked or
  slow `storage.googleapis.com` meant the worker never installed.
- **Small first install.** Precache is now the shell only: offline page,
  manifest, icons, fonts, and the JS/CSS `dist/index.html` loads — 37 files,
  about 1.6 MB. Everything else (each calculator's chunk, images) is cached the
  first time it is used, so a tool opened once works offline afterwards.
- **Pages.** Navigations are cache-first into `frelux-v6-pages` (keyed
  without the query string, newest 60 kept), refreshed in the background.
  A page never opened, with no connection or no answer within 8 s, gets
  `public/offline.html`: "You're offline", Try again (reloads by itself when
  the signal returns), and a list of the pages saved on the phone. The browser's
  own error page never shows, which Play reviews as a broken app.
- Cache version bumped v5 → v6; old caches are cleared on activate.

Tests: `e2e/offline-app.spec.ts` with `playwright-offline.config.ts`
(`npm run build && npm run test:offline`; set `PLAYWRIGHT_CHROMIUM_PATH` to
use a system Chromium). Separate config because the main one turns service
workers off. Not in CI yet; add it to the E2E job if wanted.

## Account deletion (batch 3)

`/data-request` (already public, prerendered, in the sitemap) now opens with a
"Delete your FRELUX account" section (`#delete-account`): names the web site
and the Android app, works signed out, three steps, what is deleted, what is
kept. `?type=deletion` or `#delete-account` preselects the deletion request;
a signed-in visitor's email is filled in. Requests land in
`data_subject_requests` as before (admin resolves them).

In the app: My Profile has a "Delete your account" card linking there (Play
requires an in-app way to *start* deletion). The privacy policy no longer
claims a self-serve delete button in account settings, which did not exist; it
links to the deletion page.

**Update (batch 5): deletion is now immediate.** My Profile → Delete your
account → Delete my account → type DELETE → "Delete my account permanently".
The handler lives in `supabase/functions/_shared/account-deletion.ts` and is
served by the `client-identity` Edge Function (JWT required) as
`{ action: "account_delete", confirm: "DELETE" }` — the project is at the Free
plan's 100-function ceiling, so account deletion shares that slot instead of
deploying a function of its own. It checks the caller, refuses administrator
accounts, then:
- no orders/contracts/verification history (`admin_account_has_history`):
  `admin_delete_account` deletes the auth user in one transaction (linked rows
  go with it) with an audit row in `admin_account_events`;
- with history the law requires keeping: sign-in is closed for good at once
  (banned, email replaced by `deleted-<id>@deleted.invalid`, phone and
  metadata cleared), profile name/photo/phone blanked, sessions signed out.
The person is signed out and sent to `/?account=deleted`. The deletion page
lists the self-serve steps first; the 30-day emailed request remains only for
people who can't sign in. **Deploy `client-identity`** (`supabase functions
deploy client-identity`) or the button reports an error. Uploaded files: a full
delete removes every file under `<user id>/` in every bucket; a close-and-keep
removes only the `avatars/<user id>/` folder (ID documents and escrow evidence
may be legal records). Best effort, never fails the deletion. Files saved
outside the `<user id>/` convention (e.g. some marketplace/contractor uploads
keyed by project or profile id) are not removed.

Tests: `src/components/profile/DeleteAccountSection.test.tsx` (7),
Tests: `src/pages/__behavior__/AccountDeletion.behavior.test.tsx` (5).

## Digital purchases in the app (batch 4)

`digitalCheckoutBlock()` (`src/lib/payments/app-store-policy.ts`) returns a
message in the installed app and null on the web. It is checked at the top of
every digital-goods checkout, so nothing opens Paystack, Flutterwave, BTCPay or
NOWPayments in the app whichever button the user found:
`startSubscriptionCheckout`, `initializeSubscriptionCheckout`,
`startPrintCheckout`, `startProjectPassCheckout`, `initializeApiPlanCheckout`,
`initializeBtcPayCheckout`, `initializeNowPaymentsCheckout`, and listing
promotion in `PromoteProduct.tsx`. The Pricing page shows a note, hides the
payment-method picker, and a plan button explains instead of checking out.

Left alone on purpose (physical goods / real-world services, which Play allows
to be paid outside Play Billing): marketplace orders, escrow for construction
work, procurement. Already-paid plans and credits keep working in the app.

The message does not link to the website's checkout: Play's anti-steering
rule. If sales inside the app are wanted later, integrate Play Billing via the
Digital Goods API in the TWA and route these same functions to it.

Tests: `src/lib/payments/app-store-policy.test.ts` (5),
`src/pages/Pricing.test.tsx` "inside the Google Play app" (2).

Not yet done: other upgrade buttons around the site still show (they lead to
Pricing, which then explains). Hiding them in app mode is a polish item.

## Owner actions (cannot be done from code)

1. Choose the Android package name (e.g. `com.freluxtools.app`) and create the
   upload/signing key (Play App Signing). Send the SHA-256 fingerprint(s) so
   `assetlinks.json` can be published; without it the app shows a browser URL bar.
   Put them in the hosting build environment as `ANDROID_PACKAGE_NAME` and
   `ANDROID_SHA256_CERT_FINGERPRINTS` (Play Console → Test and release → App
   integrity → App signing key certificate, SHA-256; comma-separate to add the
   upload key), redeploy, and check
   https://freluxtools.com/.well-known/assetlinks.json opens as JSON.
2. Play Console Data Safety form: list the deletion URL (batch 3).

## Log

| Batch | Commit | What |
| --- | --- | --- |
| 1 | `3eafcd5c` | App mode + ads off in the app |
| 3 | `c2ba3de0` | Account deletion page + in-app entry |
| 2 | `6937899a` | Offline worker, offline page, browser tests |
| 4 | `4b7991f9` | No outside checkout for digital goods in the app |
| 5 | `bbe25d06` | Immediate self-serve account deletion |
| 6 | `c8aa4a1f` | Upgrade buttons hidden in the app |
| 7 | `49ea2409` | Nigerian visitors default to ₦ |
| 8 | (this) | Fewer banners stacked at the top |


## Upgrade buttons in the app (batch 6)

`src/components/app/UpgradeLink.tsx` replaces every `<Link to="/pricing">`
outside the Pricing page (rail, Dashboard, My Profile, AI tools, document
and print paywalls, feature/subscription gates, ad-free notice). In the
installed app it renders nothing; gates show "Plans and purchases aren't
available in the app." instead. My Profile's credit wallet hides its two
pricing buttons in the app. The web is unchanged. Tests:
`src/components/app/UpgradeLink.test.tsx` (3).


## Naira by default (batch 7)

With no saved estimate settings, `activeCurrencyCode()` and
`useDisplayCurrency()` in `src/lib/currency` used `suggestCurrency(null)`,
which is USD, so a first-time visitor in Nigeria saw dollars. They now use
`visitorCountryCode()`: the saved market (`frelux_market`), else timezone /
browser locale, else Nigeria. A saved currency or market still wins; a New
York visitor still gets USD. Tests: `src/lib/currency/visitor-currency.test.ts` (5).


## Top-of-page banners (batch 8)

`src/components/layout/Layout.tsx`: one top notice at a time. A live site
notice (maintenance/outage) takes the slot, and the release notice waits until
it is gone. The calculator-page market caveat is now a collapsed one-line
`<details>` ("NG estimates are preliminary. Details") instead of a
four-line box. The cookie prompt was already held back until the first-visit
entry screen closes. Tests: `Layout.market-notice.test.tsx` (+1),
`Layout.top-notice.test.tsx` (2: release notice hidden while a site notice
shows, shown when none is live).


## Offline worker v7 (batch 5)

- **One worker at scope `/`.** In production notifications subscribe through
  `/app-sw.js` (`PUSH_WORKER_URL` in `src/lib/push-notifications.ts`), which
  carries the same push / click / subscription-change handlers as
  `public/sw-push.js`. Before, registering `/sw-push.js` replaced the offline
  worker until the next load. Development builds still use `/sw-push.js`.
- **Calculators offline on first launch.** `generate-sw.mjs` reads Vite's
  build manifest, takes every calculator/estimator route in `src/App.tsx`,
  and writes `dist/offline-bundle.json` (prerendered pages + page chunks, their
  imports, dynamic imports, CSS and the layout's lazy parts; ads, maps, IFC,
  PDF export and Supabase excluded). About 55 pages / 9.8 MB; over 40 MB fails
  the build. `src/lib/pwa-lifecycle.ts` asks the worker to download it in the
  installed app only, never on Data Saver, and again when the signal returns.
  Saved into `frelux-v7-offline`, outside the page/runtime limits.
- **Limits.** Runtime image/script cache capped at 250 entries; pages stay at 60.
- **Update notice.** When a newly published version takes over an open page,
  a "A new version of FRELUX is ready — Reload" notice shows once.
- Tests: `src/lib/pwa-lifecycle.test.ts`, `src/lib/manifest-screenshots.test.ts`,
  `e2e/offline-app.spec.ts` (6 checks incl. a never-opened calculator offline).
- Known: free-plan browser tabs that run the ad network's `/sw.js` (also scope
  `/`) lose offline mode while it is active. The installed app never runs it.

## Known web-only limit

In an ordinary browser tab where ads are allowed, the ad network registers its
own `/sw.js` at scope `/`. A browser keeps one worker per scope, so it and the
offline worker `/app-sw.js` can replace each other there. The installed app
never loads the ad worker, so the Play app is not affected.

## Terms acceptance (batch 9)

- Sign-up (`Register.tsx`) and Google sign-up completion (`CompleteRegistration.tsx`)
  now require an "I agree to the Terms of Service and Privacy Policy" tick
  (`src/components/legal/TermsConsent.tsx`).
- `src/components/legal/TermsAcceptanceGate.tsx`: every signed-in user who has not
  accepted the current `TERMS_VERSION` (`src/lib/legal/terms.ts`) sees a prompt they
  must accept (or sign out). Never covers the legal pages; does not block when the
  check itself fails. Bump `TERMS_VERSION` and `TERMS_CHANGES` when the terms change.
- Records go to `public.terms_acceptances` (migration
  `20261227140000_terms_acceptances.sql`, rollback included). **Apply the migration**;
  until then acceptance is kept on the device only.
- The prompt summary mentions NIN handling and immediate deletion: the Privacy Policy
  text itself still needs the NIN section.
- Tests: `TermsAcceptanceGate.test.tsx` (12), new must-agree tests on both forms.
- Dec 2026 native app: `4c929097` Capacitor shell, `5b669687` store billing, `8f388153` AdMob rewarded videos, then this handoff.
