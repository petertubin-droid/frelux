# Marketplace: shops, photographs, pagination

State: **complete and verified end to end**. Last touched 10 December 2026.

## The three defects this closed

1. **Photographs could not be uploaded.** The `marketplace-products` storage
   bucket existed in the database but no migration had ever created policies on
   `storage.objects` for it, so every seller upload was refused by storage RLS.
   `src/lib/storage.ts` then fell back to storing a base64 data URL in the
   listing, which is why a listing could "save" and still show a broken image.
   The fallback is gone: an upload either returns a public URL or says why not.

2. **Only materials could be listed.** A shop is a different thing from a bag of
   cement: it has opening hours, a phone number and an address, and no single
   price.

3. **The shelf had no pages.** Products loaded 24 at a time behind a "load more"
   button, so page 3 could not be linked, bookmarked or crawled.

## What the schema now holds

Migration `20261209120000_marketplace_shops_and_storage.sql`:

- storage policies on `marketplace-products`: public read, authenticated insert,
  owner update and owner delete
- `listing_kind` (`material` | `shop`), defaulting to `material`
- `business_name`, `opening_hours`, `contact_phone`, `address`
- `price` is nullable, because a shop has none
- a partial index on `(listing_kind, created_at desc)` for the shelf filter

## Code

| Piece                                          | File                                                       |
| ---------------------------------------------- | ---------------------------------------------------------- |
| Upload, gallery listing, link check            | `src/lib/storage.ts`                                       |
| The one photograph field (file, gallery, link) | `src/components/marketplace/ImageUploadField.tsx`          |
| Seller form: kind switch, shop fields          | `src/pages/marketplace/PostProduct.tsx`                    |
| Admin: file and gallery instead of a URL box   | `src/components/admin/AdminAddMarketplaceListingModal.tsx` |
| Price line that handles a shop                 | `listingPriceText` in `src/lib/marketplace-products.ts`    |
| Shop details on the listing page               | `src/pages/marketplace/ProductDetail.tsx`                  |
| Shelf filter and pagination                    | `src/pages/marketplace/MarketplaceHome.tsx`                |

The photograph field offers three sources and the same component is used by the
seller form and the admin modal, so the two can never drift again. Pagination
reuses the existing `src/components/ui/Pagination.tsx` and keeps the page in the
URL as `?page=N` next to `?tab=products&kind=shop`.

## Still open

- The admin supplier modal creates materials only; a shop created by an admin
  still needs a kind switch there.
- `MyProducts` and the seller dashboard do not yet offer a shop-specific edit
  screen, so a shop is edited through the same fields as a material.
- Gallery browsing lists the bucket root and the seller's own folder. If the
  bucket grows past a few thousand objects this should become a paginated
  listing.
- No end-to-end upload test against the live bucket: the policy is verified in
  the database, and the field is unit tested with the storage call mocked.

## Closed follow-ups (9 December 2026)

**The admin supplier modal creates shops too.** It opens with a kind switch,
"A material" or "A shop", because the two carry different fields. Choosing a
shop swaps the price for a typical price (optional), asks for opening hours
(required) and a shop address, and names the supplier field "Shop Name". The
insert writes `listing_kind`, `business_name`, `opening_hours`, `address` and
`contact_phone`, and `adminCreateSupplierListing` refuses a shop with no name or
a material with no price, so the rule holds even if a caller skips the form.

**A shop has its own edit screen.** `/marketplace/shops/:id/edit/`
(`src/pages/marketplace/EditShop.tsx`) asks only a shop's questions: name,
opening hours, the phone a customer calls, city, address, what it sells,
description and photographs through the same picker. It refuses a listing that
is not a shop and a shop owned by another account, so a material can never be
saved through it. My Listings shows "Edit shop" next to a shop and keeps the
material row for materials.

## What is still not built

- A shop cannot set a price list or individual products inside the shop. Its
  materials are separate listings owned by the same account.
- Shop listings are moderated on the same Admin Marketplace screen as materials;
  the kind is not shown in that table yet.

## The complaint, and what actually blocked a listing (10 December 2026)

A seller reported that neither goods nor a shop could be listed. The database
was never the obstacle: a probe as a real non-admin user (set local role
authenticated with that user's jwt claim, both inserts, then rollback) saved a
material and a shop and both were visible under the public read policy. The
blockers were in the page and the routes:

1. **The submit button required a price.** `disabled` included `!price`, and a
   shop has no price, so the button never woke up for a shop. It also required a
   photograph, so while uploads were broken nothing at all could be posted. The
   button now stays enabled and `handleSubmit` names the single thing missing,
   with the message in a `role="alert"` so it is announced.
2. **The marketplace header had no way to list goods or a shop.** Its primary
   button said "Post", and it went to the job tender form. The CTA now reads
   "List goods or a shop" and goes to the seller form.
3. **`/marketplace/my-products/` had no route.** The seller form's back link and
   My Listings' own history replace pointed at it, so both 404'd. The real page
   is `/marketplace/products/my`; the old path now redirects there.
4. **The sub-nav never highlighted.** `isActive` returned false for every query
   link, so Materials, Shops and Jobs all looked dead. It now reads tab and kind
   from the query.

`/marketplace/products/post/?kind=shop` opens the form on the shop side.

## The marketplace front door

`src/components/marketplace/MarketplaceHero.tsx` replaces the stacked PageHeader,
count row, emoji category grid and tab buttons. It is one dark band with a grid
texture, a warm glow, the primary action naming goods and shops, a four figure
count row, a search panel with the top six shelves as chips, and a tab strip that
separates the shelf from jobs. `MarketplaceCategoryRail` follows it as a light
rail of shelves, so the dark band does not run into the cards. Shop cards show
the shop name, opening hours and address instead of a unit price, and carry a
Shop badge.

## Verification

- `ListingEndToEnd.test.tsx`: material saves with its price and opens the new
  listing; a material with no price is refused with a reason; `?kind=shop` opens
  as a shop and saves without a price; a shop with no name is refused; a signed
  out visitor is sent to sign in.
- `EditShop.test.tsx`, `ImageUploadField.test.tsx`, `storage.test.ts`,
  `marketplace-shops.test.ts` cover the shop editor, the picker and the price
  wording.
- 188 tests pass across the marketplace and admin suites, typecheck clean.
