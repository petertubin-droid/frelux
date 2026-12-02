// GENERATED — do not edit by hand.
// Regenerate with: npx tsx --tsconfig tsconfig.app.json scripts/generate-home-samples.mjs
//
// The numbers come from src/lib/home/bungalow-sample.ts, which runs the same
// engines the calculator pages run. A test fails if this file and the module
// disagree.

export const HOME_SAMPLES = {
  "generatedBy": "scripts/generate-home-samples.mjs",
  "market": "NG",
  "currency": "NGN",
  "priceBookVersion": "production catalog 2026-10-13",
  "building": {
    "presetId": "wa-2br-bungalow",
    "label": "2 Bedroom Bungalow",
    "rooms": 8,
    "wallHeightM": 3,
    "wallAreaM2": 255.57,
    "grossWallAreaM2": 285,
    "openingsAreaM2": 29.43,
    "floorAreaM2": 76.89,
    "perimeterM": 95
  },
  "blockwork": {
    "blockName": "9-inch Hollow Sandcrete Block (450x225x225mm)",
    "blocks": 2483,
    "blocksPerM2": 9.25,
    "cementBags": 29,
    "sandM3": 5.02,
    "mortarMix": "1:5",
    "cost": 2454320
  },
  "floor": {
    "hardcoreM3": 15.138,
    "blindingM3": 4.037,
    "slabM3": 7.689,
    "cementBags": 52,
    "sandM3": 7.589,
    "graniteM3": 7.105,
    "cost": 1295003
  },
  "ceiling": {
    "areaM2": 76.89,
    "boards": 34,
    "cost": 492997
  },
  "paint": {
    "litres": 51.1,
    "pails": 3,
    "areaM2": 255.57
  },
  "tiers": [
    {
      "key": "economy",
      "label": "Economy",
      "note": "PVC ceiling panels on wall angles, one coat of screeding paint on the walls. No cornice, no decorative trim.",
      "total": 4078470,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 3749323
        },
        {
          "key": "ceiling",
          "label": "Ceiling",
          "total": 315647
        },
        {
          "key": "walls",
          "label": "Wall paint",
          "total": 13500
        }
      ]
    },
    {
      "key": "standard",
      "label": "Standard",
      "note": "Gypsum board ceiling on main and furring channels, screwed and jointed, cornice at the wall line, primer plus interior emulsion on the walls.",
      "total": 4317320,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 3749323
        },
        {
          "key": "ceiling",
          "label": "Ceiling",
          "total": 492997
        },
        {
          "key": "walls",
          "label": "Wall paint",
          "total": 75000
        }
      ]
    },
    {
      "key": "luxury",
      "label": "Luxury",
      "note": "The standard ceiling plus light troughs and ceiling roses, and exterior-grade emulsion on the walls for a finish that holds its colour.",
      "total": 4850820,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 3749323
        },
        {
          "key": "ceiling",
          "label": "Ceiling",
          "total": 1011497
        },
        {
          "key": "walls",
          "label": "Wall paint",
          "total": 90000
        }
      ]
    }
  ]
};

export const HOME_SAMPLES_HTML = "<h2>What a 2 bedroom bungalow costs: worked examples</h2>\n<p>These are worked examples, not illustrations. The building is FRELUX's 2 Bedroom Bungalow preset (8 rooms, 255.57 m² of wall, 76.89 m² of floor). Quantities come from the engines the calculator pages run; money comes from the bundled price book for NG (production catalog 2026-10-13), with the verification date on every rate.</p>\n<h3>Sample 1: full building cost breakdown, three finish tiers</h3>\n<p>The structure is identical in all three tiers: a finish does not change a wall. The ceiling and walls change: PVC and screeding paint, then gypsum board, cornice and interior emulsion, then troughs, roses and exterior-grade emulsion.</p>\n<p><strong>Economy</strong> ₦4,078,470</p><p role=\"img\" aria-label=\"Economy tier total ₦4,078,470 split across blockwork, ceiling and wall paint\" style=\"margin:0 0 4px;max-width:84.08%\"><span style=\"display:inline-block;height:14px;background:#7c3aed;width:77.29%\"></span><span style=\"display:inline-block;height:14px;background:#06b6d4;width:6.51%\"></span><span style=\"display:inline-block;height:14px;background:#f59e0b;width:0.28%\"></span></p><p><strong>Standard</strong> ₦4,317,320</p><p role=\"img\" aria-label=\"Standard tier total ₦4,317,320 split across blockwork, ceiling and wall paint\" style=\"margin:0 0 4px;max-width:89.00%\"><span style=\"display:inline-block;height:14px;background:#7c3aed;width:77.29%\"></span><span style=\"display:inline-block;height:14px;background:#06b6d4;width:10.16%\"></span><span style=\"display:inline-block;height:14px;background:#f59e0b;width:1.55%\"></span></p><p><strong>Luxury</strong> ₦4,850,820</p><p role=\"img\" aria-label=\"Luxury tier total ₦4,850,820 split across blockwork, ceiling and wall paint\" style=\"margin:0 0 4px;max-width:100.00%\"><span style=\"display:inline-block;height:14px;background:#7c3aed;width:77.29%\"></span><span style=\"display:inline-block;height:14px;background:#06b6d4;width:20.85%\"></span><span style=\"display:inline-block;height:14px;background:#f59e0b;width:1.86%\"></span></p>\n<table><caption>Cost by package and finish tier, NGN</caption><thead><tr><th scope=\"col\">Package</th><th scope=\"col\">Economy</th><th scope=\"col\">Standard</th><th scope=\"col\">Luxury</th><th scope=\"col\">Total</th></tr></thead><tbody><tr><th scope=\"row\">Economy</th><td>₦3,749,323</td><td>₦315,647</td><td>₦13,500</td><td><strong>₦4,078,470</strong></td></tr><tr><th scope=\"row\">Standard</th><td>₦3,749,323</td><td>₦492,997</td><td>₦75,000</td><td><strong>₦4,317,320</strong></td></tr><tr><th scope=\"row\">Luxury</th><td>₦3,749,323</td><td>₦1,011,497</td><td>₦90,000</td><td><strong>₦4,850,820</strong></td></tr></tbody></table>\n<h3>Sample 2: masonry and blockwork for the same bungalow</h3>\n<p>9-inch Hollow Sandcrete Block (450x225x225mm): 2,483 blocks at 9.25 per m² of wall (10 mm joint, 5% waste), 29 bags of cement and 5.02 m³ of sand, ₦2,454,320.</p>\n<h3>Sample 3: POP ceiling over 76.89 m²</h3>\n<p>34 gypsum boards with channels, screws, cornice and labour, ₦492,997.</p>\n\n<h3>Sample 4: paint for the same walls</h3>\n<p>255.57 m² of wall at two coats and 10 m² per litre is 51.1 litres, or 3 pails of 20 litres. The paint calculator on this page runs the same engine.</p>\n<p><small>Quantities are engine estimates, not a fixed-price quotation. Where a market has no verified price for a material, FRELUX shows the line as unpriced rather than estimating it. Confirm sizes and rates with your supplier before ordering.</small></p>";
