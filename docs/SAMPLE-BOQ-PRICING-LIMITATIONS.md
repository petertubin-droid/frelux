# Sample BOQ pricing and coverage notes

## Scope

The homepage worked sample is a Nigeria reference estimate, not a globally priced quote, construction design, or complete priced BOQ. The platform's 43 construction-market typologies are not the same as 43 verified local price books. The sample intentionally remains in NGN outside Nigeria; it is not converted into another market's currency.

## FRELUX paint rates

The Standard tier uses FRELUX Matt, 20 L at ₦50,000 per pail. The Luxury tier uses FRELUX Satin, 20 L at ₦100,000 per pail. These two prices were supplied by the owner and have not been independently verified. Paint coverage and primer coverage are estimates in the worked sample and must be confirmed against current product data sheets and surface conditions. No independently checked manufacturer coverage claim is made.

## Not priced

The sample does not include engineer-designed columns, beams, lintels, rebar, formwork, roof timber carpentry, doors/windows, or market-specific electrical/plumbing and regulatory requirements unless a line explicitly shows a measured quantity and sourced rate. The 3-bedroom sample BOQ leaves newly added design-dependent lines unpriced until project drawings, engineering schedules, and local supplier/installer quotes are available. Its legacy illustrative quantities and rates are not independently verified and must not be used as a live quote.

## Fingerprint

The sample SHA-256 is only a fingerprint of the document content. It is not a professional certification, price verification, or blockchain timestamp.

## Homepage full-building sample: lintels

The homepage full-building sample (`buildFullBuildingSample` in `src/lib/home/bungalow-sample.ts`) now prices the lintels' concrete, main bars, binding wire and formwork from the market book, on a stated nominal detailing: a 225 x 150 mm section, four Y12 bars with 10% for laps and cutting, links at 200 mm, 10 kg of binding wire per tonne of bar and one-use formwork to the soffit and both sides. Links are counted but not priced (the book has no link-bar rate), and casting labour is not included. This is a takeoff basis for short domestic openings, not a design; the engineer's lintel schedule replaces it. Columns, beams other than the lintels, and their reinforcement and formwork remain unpriced.

