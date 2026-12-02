# US-native positioning: proposed data for review

FRELUX is masonry-first: screeding, POP ceilings, sandcrete blockwork. That is
right for Nigeria and the UK and wrong for a US wood-frame house. The arithmetic
for the US assemblies ships in `src/lib/us-market/assemblies.ts`; the mechanism
for ZIP-code labour ships in `src/lib/us-market/zip-labor.ts`. Neither carries a
price or a city index, because those are market facts and they are proposed here
for approval rather than seeded.

## 1. ZIP to labour index (blocking ZIP pricing)

`zip-labor.ts` computes `adjusted rate = base rate x local index` and reports the
basis. `ZIP_LABOR_STATUS` is `pending_review`, so every answer today returns the
national baseline with `available: false`.

To switch it on, three things are needed:

1. **A ZIP-to-metro table.** The authoritative source is the Census ZIP Code
   Tabulation Area to Core Based Statistical Area relationship, published with
   each decennial census and updated by HUD crosswalks. It cannot be typed from
   memory: ~42,000 ZCTAs, and a guessed mapping would put a Texas rate on a New
   York job.
2. **Metro labour indices against a stated base year.** BLS OEWS publishes
   employment and wage estimates by metro; a defensible index is the trade's
   mean hourly wage in the metro divided by the national mean, base year stated
   on the page. RSMeans city cost indexes are licensed data and cannot be
   copied into the product.
3. **A licence decision per source.** BLS data is public domain; RSMeans and
   Homewyse are not.

Until then the UI must say the adjustment is not applied. It does.

## 2. Retail catalogue depth (proposed, not seeded)

The comparison cites sample retail prices from Home Depot and Ace. What is
proposed for review:

- which retailer feeds each material role, and whether the price is a store
  price for a ZIP or a national online price;
- refresh cadence, and how a stale price is marked;
- whether the figure is used for a quote or only shown as a reference.

No price should be added to a seeded table until those three answers are agreed.

## 3. US-native assemblies (shipped, no prices)

Counted from stated coverage rates, each overridable:

- `studWall`: studs `ceil(length_in / spacing) + 1`, plates `3 x length`,
  board `ceil(area x (1 + waste) / 32)`, tape, compound, screws.
- `drywall`: sheets, tape, compound, screws for an already measured area.
- `shingleRoof`: squares `area / 100`, bundles `3 x squares`, underlayment
  `ceil(sqft / 400)`, nails `320 x squares`, ridge cap `20 lf per bundle`.

These are quantity rules, not market data, which is why they ship without a
review gate. The waste and coverage constants are conventional allowances and
are printed in every expression.

## 4. Terminology

US pages should read drywall, joint compound, sheetrock, shingles, studs, CMU,
not screeding or POP. The US market profile already maps two of these in
`local_terminology`; the remaining template names and page copy are a content
change and are listed here rather than renamed silently, because a renamed slug
breaks a live URL.
