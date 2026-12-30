# Price coverage

What FRELUX can actually price, per market, and why the gaps exist. Written
2026-10-31 after probing supplier catalogues and finding one false match in the
live book.

## The rule this document follows

A market is covered when its own suppliers publish prices FRELUX can read, and
those prices clear the consensus path. A registered source is not coverage. A
staged product is not coverage. An observation is not coverage. Only a price in
the book that a calculator can use is coverage.

## How a supplier becomes a price

1. **Probe.** `scripts/price-scan/probe-catalogues.mjs` asks a candidate for a
   machine readable catalogue (Shopify `/products.json`, WooCommerce store API)
   and counts products that are building materials, not tools.
2. **Register.** Passing sources are added to `price_scan_sources` with a source
   class, licence and attribution. Provenance is recorded, never implied.
3. **Stage.** The six-hourly sync writes every product row to
   `catalogue_products`.
4. **Match.** A row needs the market's material prefix, the same product noun
   and the same package size. Tool titles are refused outright by
   `catalogue_title_is_tool()`.
5. **Observe.** `apply_catalogue_aliases()` writes `market_price_observations`.
6. **Promote.** Consensus fills `market_material_prices`, which is what the
   estimation engine reads. One observation is never promoted on its own.

## Live state, market by market

| Market | Local price book                 | Verified supplier catalogues            | What is missing                                        |
| ------ | -------------------------------- | --------------------------------------- | ------------------------------------------------------ |
| NG     | 35 of 40 prices local            | n/a (community reporting is the path)   | freshness on 5 rows                                    |
| US     | 55 of 71 local                   | none registered                         | no supplier catalogue probed yet                       |
| GB     | 39 of 59 local, 20 exchange-rate | Bravikon (sand, verified in production) | blocking of large merchants (403)                      |
| AU     | 16 materials                     | Plyco (2 observations written)          | Australian material rows for timber and panel products |
| CA     | 15 materials                     | Handley Lumber (250 staged, 0 mapped)   | Canadian material rows for lumber                      |
| AE     | 16 materials                     | none                                    | no reachable catalogue found                           |
| MX     | 16 materials                     | none                                    | no machine readable catalogue found                    |
| CN     | 24 materials                     | none                                    | no reachable catalogue found                           |

## What was learned the hard way

**Tools masquerade as materials.** Paint Access passed the first probe with 136
"building" matches. Reading the titles showed sprayers, roller sleeves and
hoses. The harness now subtracts tool nouns, and the database refuses tool
titles at the money boundary.

**False matches were already live.** A Canadian "Irwin 18 inch Pipe Wrench" had
been auto-mapped to `ca-pipe-drainage`, which would have priced drainage pipe
off a wrench. The observation was deleted, the row quarantined, and
`catalogue_title_is_tool()` now guards the write path (migration
`20261031130000_catalogue_tool_guard.sql`).

### AU and CA: the naming gap is closed (2026-10-31)

Both catalogues were staged and mapped at zero. Two separate causes, both now
fixed:

1. **Naming.** Supplier rows were scored against catalogue names in a single
   vocabulary. Australian merchants sell Villaboard and Gyprock, Canadian ones
   sell Sheetrock and OSB, and none of those words appear in the catalogue.
   `supabase/functions/_shared/supplier-aliases.ts` rewrites a row into
   canonical terms before scoring, per market, and `matchMaterials` now takes
   the market. Catalogue names also lose their `(AU)`/`(CA)` suffix, which no
   supplier repeats and which alone could block a perfect match.
2. **Missing rows.** The AU catalogue held paint and rebar, the CA catalogue
   held gypsum and pipe, and the merchants sell plywood and lumber. Rows for the
   staged products are declared in
   `supabase/migrations/20261031180000_au_ca_material_rows.sql`, unpriced on
   purpose: a merchant listing a product is not a price.

Verified by `scripts/price-scan/au-ca-alias-report.ts`, which writes
`data/price-scan/au-ca-alias-map.json`:

| Market | Retailer       | Bound           | Refused                                |
| ------ | -------------- | --------------- | -------------------------------------- |
| AU     | Plyco          | 3 of 3          | 0                                      |
| CA     | Handley Lumber | 1 of 1 material | 2 (Construction Screws, Dock Hardware) |

The two refusals are the point, not a shortfall: a fastener has no material row
and never will. `supabase/functions/_shared/au-ca-coverage.test.ts` fails if a
row or an alias is removed.

Both migrations are applied to project `nfgaaohweygwydoelxnf` (2026-10-31) and
the four rows are confirmed present in `estimation_materials` with units
attached. They carry no price, so AU and CA still show no local coverage; what
changed is that an observation can now land, where before it had no target.

**The bottleneck is the material catalogue, not the suppliers.** AU and CA
material lists are pipes, rebar and a few branded products. A general merchant
selling lumber and sheet goods has nothing to attach to. Coverage grows by
adding material rows that verified suppliers actually price, one honest row at a
time. Two Australian plywood rows were added this way and now carry observations
from Plyco at AUD 537.99 and 557.20.

**A market must exist before it can be covered.** Ireland was registered and
staged 458 rows before anyone checked that Ireland is not one of the 32 priced
markets. The source is deactivated with its rows retained.

## To add a market

1. Find a merchant with a public catalogue: a Shopify store's
   `/products.json`, or a WooCommerce store's `/wp-json/wc/store/products`.
2. Run the probe and read the examples, not just the count.
3. Check the market's material list has rows the products can map to. If not,
   add the material rows first, with a clear name and unit.
4. Register the source, let the sync stage it, then approve the first mappings
   in `/admin/market-prices`.
5. Re-run the scan and confirm the market's verification snapshot in
   `src/lib/international/price-verification.json` improves. If it does not, the
   coverage claim on the site does not change either.

## The six requested markets, probed on 2026-10-31

Every market leader in China, Canada, Mexico, Australia, the UAE and Italy was
asked for a machine readable catalogue. Not one obliged.

| Market | Leader            | Answer                                               |
| ------ | ----------------- | ---------------------------------------------------- |
| CN     | Alibaba           | no catalogue to a server request                     |
| CN     | Made-in-China     | 404 on both endpoints                                |
| CA     | Home Depot Canada | no response to server fetch                          |
| CA     | Rona              | 403                                                  |
| CA     | Kent              | 404                                                  |
| MX     | CEMEX             | 400 to server fetch                                  |
| MX     | Interceramic      | 404                                                  |
| AU     | Bunnings          | no response                                          |
| AU     | Beaumont Tiles    | reachable, but 229 of 231 products are $0.00 samples |
| AE     | Danube Home       | 404                                                  |
| AE     | ACE Hardware UAE  | 404                                                  |
| IT     | Leroy Merlin      | 403                                                  |
| IT     | Bricocenter       | 403                                                  |
| IT     | Tecnomat          | 403                                                  |
| US     | Home Depot        | 404                                                  |
| US     | Lowe's            | 403                                                  |
| GB     | Screwfix          | 404                                                  |

The pattern is not bad luck. Large merchants block server-side fetch or run
platforms with no public product API, while small merchants publish freely. That
is why coverage grows from mid-size merchants such as Plyco, and why scraping
leaders will never be the answer here.

What this means per market:

- **AU** gained real plywood prices from Plyco. Beaumont Tiles is a showroom
  sample catalogue and is deactivated. More merchants like Plyco are the path.
- **CA** has Handley Lumber staged and waiting. Canada's material list is pipes,
  rebar and gypsum, so lumber has nowhere to land until CA material rows exist.
- **MX, AE, CN, IT** have no verified source and no reachable catalogue. Gulf and
  Italian merchants trade through price lists and distributors, so these are
  outreach markets. Community price reporting on the material tracker is the only
  live path in the meantime.

All seventeen leaders are recorded in `price_scan_sources` with
`access_status = blocked_or_unavailable` and `is_active = false`, so the outreach
list lives next to the price book and nobody probes the same dead end twice. The
same evidence is in `scripts/price-scan/market-leaders.json`.

## Trade forms are market specific

A price is a number attached to a way of buying. Some ways of buying exist in
one market and nowhere else. The FX reference seed copied every active Nigerian
material into every other market, which is defensible for materials whose trade
form is universal (a bag of cement, a cubic metre of sand) and wrong for local
delivery units.

Two slugs are Nigerian buying conventions with no counterpart elsewhere:
`sand-per-trip` and `granite-per-trip`, a five-tonne tipper load. Nobody in
Leeds or Ohio orders a trip of sand, so quoting one is not a local price.

Three things now enforce this, because one was not enough:

1. `src/lib/international/trade-forms.ts` names the forms and answers whether a
   slug can be priced in a market.
2. `fetchMarketPriceBook` drops them from both the market's own rows and the
   Nigerian reference fallback. That fallback mattered: deleting the US row
   alone would have handed a US visitor the naira tipper price instead.
3. Migration `20261031140000_deactivate_ng_only_trade_forms` deactivated the 40
   rows already seeded into other markets, so exports, admin views and any
   direct reader stop seeing them too. Rows are deactivated, never deleted.

The bar for adding a slug to that list is strict: it must be a buying convention
with no counterpart market, not a material we would rather price differently. A
differently named or differently packed material is a catalogue row to add.

## GB found a real merchant; US is still closed

The viable path is a merchant small enough to expose a machine readable
catalogue and still sell bagged materials in real local packs. GB now has one.

**Discount Building Supplies** (`discountbuildingsupplies.co.uk`) runs
WooCommerce with its Store API open: 100 products, 100 priced, 28 of them
building materials. It sells what the GB book has been faking with FX:
Mannok Master Grade Cement 25 kg at £6.50, Plastering Sand 20 kg at £2.99 and
Grano Dust 0-4 mm 20 kg at £2.99. Registered in `price_scan_sources` as an
`open_api` retail catalogue and its 100 products staged in `catalogue_products`
as `unmapped`.

Staged is not priced. Mapping and promotion still need the scan run, and one
source cannot make a price verified, so GB cement stays a reference figure until
a second merchant corroborates it.

**US** remains closed after twelve candidates. The pattern is consistent and
worth recording so nobody repeats it:

| Candidate                                                                                     | Result                                           |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Home Depot, Menards, Ace, Zoro                                                                | 403, server-side fetch blocked                   |
| Cottins Hardware, Sutherlands, True Value, HardwareStore, Kuiken Brothers, McCoy's, 84 Lumber | no machine readable catalogue                    |
| City Hardware                                                                                 | page loads, no catalogue endpoint                |
| Lumberjax                                                                                     | WooCommerce, 8 products, none building materials |

US independents publish no product feed and the chains block fetchers. Until a
US merchant with a real catalogue appears, the US book's cement and aggregate
rows cannot be corroborated locally. Outreach, or a US supplier whose own
e-commerce runs on Shopify or WooCommerce, is the only route.

### The full GB catalogue, and why it matters more than the first page

The Woo store pages at 100 products; `X-WP-Total` says 357. Staging only the
first page hid the materials that mattered, because aggregates and blocks sit
deeper in the catalogue. All 357 are now staged and every one is priced.

What it sells, and what the GB reference figures claim for the same thing:

| Item                               | Real price | Derived per book unit    | GB reference now |
| ---------------------------------- | ---------- | ------------------------ | ---------------- |
| Mannok cement 25 kg                | £6.50      | £13.00 per 50 kg         | £6.00            |
| Grit Sand, 900 kg bulk bag         | £50.00     | £88.89/m³ at 1600 kg/m³  | £10.08           |
| Red Building Sand, 900 kg bulk bag | £50.00     | £88.89/m³ at 1600 kg/m³  | £10.08           |
| MOT Type 1, 900 kg bulk bag        | £50.00     | £100.00/m³ at 1800 kg/m³ | not priced in GB |
| Solid Dense 7.3N block, 100 mm     | £1.50      | £1.50 each               | £0.38            |
| Solid Dense 7.3N block, 140 mm     | £1.80      | £1.80 each               | £0.38            |
| Fibolite 100 mm                    | £2.00      | £2.00 each               | £0.38            |
| Thermalite 3.6N 100 mm             | £2.20      | £2.20 each               | £0.38            |

The UK reference book understates sand by roughly 8.8x and blockwork by roughly
4x. Anyone costing a slab or a wall in GBP today is being given a number that
cannot buy the material. That is the concrete cost of leaving these rows as
exchange-rate references, and it is the argument for promoting them.

Density is the one judgement call, so it is stated rather than buried: sand at
1600 kg/m³ dry and Type 1 at 1800 kg/m³ loose. A half-tonne error in either moves
the per-m³ figure by about 6%.

Blocks must be mapped by specification, not by the word "block". A 100 mm dense
unit at £1.50 and a 100 mm aerated unit at £2.20 are not interchangeable, and the
140 mm unit is a different row again. Mapping the cheapest listing to
`block-per-piece` would understate every 140 mm wall.

Promotion is still blocked on the service-role key. These 357 rows are staged and
auditable, not yet priced into the book.

### Correcting a price the scan will not touch

The weekly scan is deliberately conservative: a fetched price becomes a
candidate only when it sits within `SANE_BAND` of the price already in the book.
GB cement moving from £6.00 to £13.00 is a 117% drift, so the scan classifies it
`out_of_band` and refuses. That is the right behaviour for a routine refresh and
the wrong tool for a correction, because the whole problem is that the old
figure was fabricated. Large corrections therefore need a reviewed write with
its evidence recorded, not a scan.

Three GB rows were corrected that way on 2026-10-31, each carrying the retailer
URL and the arithmetic in both `notes` and `price_source`:

| Material          | Was    | Now    | Basis                                           |
| ----------------- | ------ | ------ | ----------------------------------------------- |
| `cement-per-bag`  | £6.00  | £13.00 | £6.50 per 25 kg bag, doubled to the 50 kg basis |
| `sand-per-m3`     | £10.08 | £88.89 | £50 per 900 kg bulk bag at 1600 kg/m³           |
| `block-per-piece` | £0.38  | £1.50  | 100 mm dense 7.3N unit, £1.50 each              |

The service-role key came from the Management API (`/v1/projects/{ref}/api-keys`)
rather than a hand-typed secret, so nothing needed storing.

Two defects found while doing it:

1. The classifier read only `notes`, while reviewed corrections wrote their
   evidence to `price_source`. A corrected row kept its old FX sentence in
   `notes` and went on being counted as a reference, so the coverage number
   would not move even after a correct fix. Both columns now count, and the
   apply path writes both.
2. `--apply` inserts a new `estimation_prices` row rather than updating the
   existing one, and there is no unique constraint on (market, ref_id,
   price_type). A real apply would leave two active prices for one material and
   nothing would say which wins. Not yet fixed: `sources.json` is empty, so the
   insert path cannot run today.

Open reconciliation: the book holds 64 active GB material prices and 20 carry an
FX note, while the scan reports 60 rows at 18 references. Four rows are outside
the scan's view for a reason not yet established. The corrected three sit in the
book's own count.

## Roofing and timber handoff (2026-12-30)

Roofing sheet batches 1-2 (`20261230018000`, `20261230019000`) were applied to
`nfgaaohweygwydoelxnf`. Batches 3-7 (`20261230020000` to `20261230024000`) are
committed but **not yet applied**: run them in order, then recheck the book.
"FX" means the market still prices the item off the exchange-rate placeholder
from the NG book, or has no row.

- **Roofing sheet** (`roofing-sheet-per-piece`, stored per 1.5 m2 panel, plus
  `roofing-sheet-per-m2`): real in NG, US, GB, CA, AU, ZA, KE, DE, FR, IN, BR, MX
  (batches 1-2); ES, IT, PL, SE, NL, AT, NZ, PT (3); BE, DK, NO, FI (4);
  IE, CH, AE, PH, TZ, TR (5); PK, EG, TH (6); JP, SG (7).
  Still FX: CI, CN, GH, ID, KR, MY, SA. Searches on 2026-12-30 found only price
  guides or listings without a sheet width or unit (GH guides give ranges; KR
  and MY list per metre with no cover width; ID listings omit width; SA lists
  per piece with no size). Do not seed those from guesses.
- **Ridge cap** (`ridge-cap-per-meter`) and **fascia** (`fascia-per-meter`):
  real in NG only; FX in every other market.
- **Timber 50 x 100** (`timber-per-m`): still FX in CH, CI, CN, EG, ES, ID, IN,
  IT, KR, MX, PK, PT, SA, SG, TH, TZ.
- **Gutter, downpipe, concrete tile**: earlier batches on 2026-12-30; roughly
  half the markets are real.

Many captures are sheet area, not net cover (each note says which); low
confidence rows are flagged in `scan_confidence`.

`roof-price-batches.test.ts` now also checks every roofing sheet batch: the
placeholder is switched off only in markets that batch prices, before the
insert; panel and per-m2 rows come from one capture; each per-m2 price falls in
a USD 3-60 band after a rough rate (catches a slipped decimal); the rollback
names the same markets; and no market is priced by two sheet batches.

Next batches, in order: the seven sheet markets above when a merchant page with
size and price turns up, then ridge cap and fascia market by market, then the
timber gaps. Copy the batch 3 generator pattern (capture list, FX switch-off
before insert, `where not exists`, rollback by notes tag) and add the file to
`roof-price-batches.test.ts`.
