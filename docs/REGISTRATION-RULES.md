# Registration rules: phone, country, and who needs a NIN

The rule the owner asked for after seeing the admin user list: no account exists
without a phone number and a country, and a client account cannot exist without
an identity document. This is how it is enforced, where each piece lives, and
what a pro worker does instead.

## The rules

| Rule | Client | Pro worker |
| --- | --- | --- |
| Mobile number | Required | Required |
| Country | Required, one of `registration_countries` | Required, one of `registration_countries` |
| Identity document (11-digit NIN in Nigeria) | Required at registration | Optional at registration, asked for later |

A pro worker who adds the document and passes an administrator's review gets the
**FRELUX Verified** badge on their profile and listings.

## Where it is enforced

1. **The database, for every signup path.** `handle_new_user()`
   (`20261227110000_registration_requires_phone_country_and_client_id.sql`)
   refuses an email signup with no mobile number, no listed country, or (for a
   client) no identity document. The registration form is not the authority; a
   direct call to the auth API hits the same wall.

2. **Google signups, which cannot be blocked at INSERT.** A Google consent
   screen is not FRELUX's, so the account exists before anyone can ask for a
   phone number. The trigger writes the profile with
   `profiles.registration_completed = false` instead of failing with "Database
   error saving new user", and:

   - `RegistrationGate` (`src/components/auth/RegistrationGate.tsx`) replaces
     every route except `/complete-registration` and the auth pages with the
     completion page;
   - `/complete-registration` collects the number, the country and, for a
     client, the identity document;
   - `complete_registration(phone, country, id type, id number)` is the only
     thing that sets the flag true, and it validates the same rules as the
     trigger.

   Accounts that existed before this rule default to `registration_completed =
   true`, so nobody who has been using the site is locked out.

3. **The registration form** (`src/pages/Register.tsx`) marks the NIN and the
   international document as required for a client and optional for a pro
   worker, and says why.

## The pro worker's route to the badge

A worker may register without a document. `ProConnectDashboard` shows
`IdentityBadgePrompt` until the document is verified or already under review;
the prompt links to the verification request form on the same page, which calls
`submit_identity_document()`. An administrator approves it, which stamps
`pro_profiles.identity_verified_at` and raises the badge to FRELUX Verified.

## Tests

- `src/lib/__tests__/auth-signup-trigger.test.ts`: the trigger requires a phone
  and a country, requires an identity from a client and not from a worker, and
  `complete_registration` exists with the same rules.
- `src/lib/registration/completion.test.ts` and
  `src/pages/CompleteRegistration.test.tsx`: who is held, what the page asks
  for, what it sends, and that it only leaves when the database said so.
- `src/components/auth/RegistrationGate.test.tsx`: the gate holds an unfinished
  account on every page but the way out.
- `src/pages/Register.test.tsx` and `Register.behavior.test.tsx`: a client with
  no NIN is refused before `signUp`, a worker is not.
- `src/components/pro-connect/IdentityBadgePrompt.test.tsx`: the badge prompt
  appears only when there is something to ask.

## Verified against the live project

Real inserts through the trigger: no phone refused, client without a NIN
refused, client with a 10-digit NIN refused, worker without a NIN accepted,
Google signup created unfinished. Then, as that Google account,
`complete_registration` refused a client with no identity, refused a country the
site does not list, refused an anonymous caller, and stored the phone, country
and NIN when given them. The test accounts were deleted afterwards.
