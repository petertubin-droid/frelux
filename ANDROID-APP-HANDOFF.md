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
| Account & data deletion URL | **Done (batch 3).** URL for the Data safety form: `https://freluxtools.com/data-request#delete-account` | `src/pages/legal/DataRequest.tsx`, `src/pages/Profile.tsx`, `src/pages/legal/PrivacyPolicy.tsx` |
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

**Owner to confirm:** the page promises deletion within 30 days and keeps only
legally required payment records and anonymous stats. Make sure that matches
how requests are actually handled. A real self-serve "delete now" (Edge
Function with the service role deleting the auth user and their rows) is a
possible later upgrade; not needed for Play.

Tests: `src/pages/__behavior__/AccountDeletion.behavior.test.tsx` (5).

## Owner actions (cannot be done from code)

1. Choose the Android package name (e.g. `com.freluxtools.app`) and create the
   upload/signing key (Play App Signing). Send the SHA-256 fingerprint(s) so
   `assetlinks.json` can be published; without it the app shows a browser URL bar.
2. Play Console Data Safety form: list the deletion URL (batch 3).

## Log

| Batch | Commit | What |
| --- | --- | --- |
| 1 | `3eafcd5c` | App mode + ads off in the app |
| 3 | (this) | Account deletion page + in-app entry |
