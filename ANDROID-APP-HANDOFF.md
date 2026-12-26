# Android app (Google Play) handoff

Goal: ship freluxtools.com to Google Play as a Trusted Web Activity (TWA),
packaged with Bubblewrap or PWABuilder, without breaking the website.
Source of the checklist: the "Play Store & PWA Readiness" audit (2026-12-26).

## Status by audit item

| Audit item | Status | Where |
| --- | --- | --- |
| Web app manifest | Already live and valid at `/manifest.json` (served as `application/manifest+json`, linked in `<head>`). `start_url` now `/?source=app` so every launch is recognised as the app. | `public/manifest.json` |
| AdSense inside the app | **Done (batch 1).** Installed app = no ads of any kind. | see "App mode" below |
| Offline service worker + fallback page | To do (batch 2) | `public/sw-template.js`, `scripts/generate-sw.mjs` |
| Account & data deletion URL | To do (batch 3) | `src/pages/legal/DataRequest.tsx` |
| Google Play Billing (no Paystack/crypto checkout in the app) | To do (batch 4) | pricing / checkout |
| Digital Asset Links (`/.well-known/assetlinks.json`) | To do: needs the app's package name and signing-key SHA-256 from the owner | `public/.well-known/` |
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

## Owner actions (cannot be done from code)

1. Choose the Android package name (e.g. `com.freluxtools.app`) and create the
   upload/signing key (Play App Signing). Send the SHA-256 fingerprint(s) so
   `assetlinks.json` can be published; without it the app shows a browser URL bar.
2. Play Console Data Safety form: list the deletion URL (batch 3).

## Log

| Batch | Commit | What |
| --- | --- | --- |
| 1 | (this) | App mode + ads off in the app |
