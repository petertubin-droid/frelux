# Proposed POP ceiling prices: Ghana and Kenya

Status: **proposed, not seeded.** Nothing in this file has been written to the
price book. Ghana and Kenya both offer the POP ceiling calculator, and neither
prices POP cement, so both currently resolve to a board method. Filling these
rows is what makes their calculator produce a real number.

Research date: 2026-12-05. Currency: local, as quoted. Evidence grades follow the
book's own scale: `low` means a marketplace listing or a secondary price guide
rather than a supplier's own price list.

## Ghana (GHS)

| Material | Proposed | Unit | Source | Evidence | Note |
| --- | --- | --- | --- | --- | --- |
| POP Cement | 85 | 40 kg bag | https://jiji.com.gh/165-cement | low | A live listing, "Top White POP Cement 40kg \| Plaster of Paris", GH₵85. Two secondary guides put the same bag at ₵80-95 (accra.cool) and GH₵110 (Africa Building Hub, 2026-12-05), so 85 sits inside the observed band rather than at its top. |
| Cornices | 70 | 2.4 m length | https://supplymaster.store/products/pop-ceiling-cornice-mould-2-4-m-interior-decorative-finish | low | Sold by the 2.4 m mould at GH₵70, i.e. about GH₵29/m. A guide quotes GHS 20-60 per linear metre for coving, which overlaps at the low end; the listing is the firmer figure. |
| PVC Ceiling Panels | 110 | panel | https://accra.cool/build/ceiling | low | Secondary price guide quoting ₵110-190 per PVC ceiling panel. Needs a supplier page before it is trusted; the spread is too wide to seed a single number. |

## Kenya (KES)

| Material | Proposed | Unit | Source | Evidence | Note |
| --- | --- | --- | --- | --- | --- |
| Furring Channels | 320 | 2.8 m length | https://jiji.co.ke/mombasa-road/building-materials/hut-furring-channels-zQpb43IZQtPyKTivECQU8KC3.html | low | Listed as 69.5 x 21 x 2800 mm at KSh 320, i.e. about KSh 114/m. A second listing offers "channels for drywall ceilings and partitions" at KSh 140 without a stated length, so it cannot be converted to a metre rate yet. |

## Not found, and therefore not proposed

Ghana still needs: main channels, furring channels, wall angles, drywall screws,
nails, ceiling roses, light troughs, water.

Kenya still needs: POP cement, gypsum powder, main channels, cornices, ceiling
roses, light troughs, PVC ceiling panels, wall angles, drywall screws, nails,
water.

These are the rows that block a Kenyan POP takeoff entirely: without POP cement
there is no method, and without channels there is no fixing schedule.

## What happens on approval

Each approved row is written into the price book with its source URL, its
observed date and its evidence grade. Because the URL travels with the price, the
row becomes a scan target automatically through
`src/lib/international/scan-sources.ts`: the scanner and the admin Price Tracker
will re-read that page without a second place to edit.

A row approved as a range (the Ghana PVC panel) is not seeded until one supplier
page fixes a number. A range in the book would price a takeoff at a figure no
merchant quoted.
