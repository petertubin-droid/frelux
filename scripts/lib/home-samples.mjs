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
    "boards": 38,
    "cost": 553547
  },
  "paint": {
    "litres": 51.1,
    "pails": 3,
    "areaM2": 255.57
  },
  "full": {
    "building": {
      "presetId": "wa-2br-bungalow",
      "label": "2 Bedroom Bungalow",
      "rooms": 8,
      "wallHeightM": 3,
      "wallAreaM2": 255.57,
      "grossWallAreaM2": 285,
      "openingsAreaM2": 29.43,
      "floorAreaM2": 76.89,
      "perimeterM": 95,
      "lengthM": 9.4,
      "widthM": 8.2
    },
    "structure": {
      "materialsTotal": 7993782.25,
      "labourTotal": 3703527.26,
      "contingency": 0,
      "grandTotal": 12282174.99,
      "stages": [
        {
          "label": "Site & Foundation",
          "materials": 3310216.38,
          "labour": 815424.67,
          "total": 4125641.05
        },
        {
          "label": "Ground Floor",
          "materials": 1066331.54,
          "labour": 92496,
          "total": 1158827.54
        },
        {
          "label": "Wall Construction",
          "materials": 2648671.33,
          "labour": 454426.59,
          "total": 3103097.92
        },
        {
          "label": "Structural Frame",
          "materials": 0,
          "labour": 0,
          "total": 0
        },
        {
          "label": "Roofing",
          "materials": 968563,
          "labour": 636180,
          "total": 1604743
        }
      ],
      "priceDate": "2026-12-03",
      "priceSource": "FRELUX reference prices, Nigerian market (edit in Step 8; verify before ordering)"
    },
    "plastering": {
      "areaM2": 511.14,
      "cementBags": 52,
      "sandM3": 7.2,
      "cost": 801200
    },
    "openings": {
      "doors": 7,
      "windows": 9,
      "areaM2": 29.43
    },
    "tiers": [
      {
        "key": "economy",
        "label": "Economy",
        "pricedTotal": 18273580.75,
        "stages": [
          {
            "key": "btr-site_preparation",
            "label": "Site & Foundation",
            "total": 4125641.05,
            "priced": true
          },
          {
            "key": "btr-ground_floor",
            "label": "Ground Floor",
            "total": 1158827.54,
            "priced": true
          },
          {
            "key": "btr-walls",
            "label": "Wall Construction",
            "total": 3103097.92,
            "priced": true
          },
          {
            "key": "lintels",
            "label": "Lintel casting",
            "total": 84866.76,
            "priced": true
          },
          {
            "key": "btr-roofing",
            "label": "Roofing",
            "total": 1604743,
            "priced": true
          },
          {
            "key": "btr-overhead",
            "label": "Preliminaries, supervision and contingency",
            "total": 2289865.48,
            "priced": true
          },
          {
            "key": "plastering",
            "label": "Plastering",
            "total": 801200,
            "priced": true
          },
          {
            "key": "ceiling",
            "label": "Ceiling",
            "total": 331047,
            "priced": true
          },
          {
            "key": "tiling",
            "label": "Floor tiling",
            "total": 2375992,
            "priced": true
          },
          {
            "key": "plumbing",
            "label": "Plumbing installation",
            "total": null,
            "priced": false
          },
          {
            "key": "electrical",
            "label": "Electrical installation",
            "total": null,
            "priced": false
          },
          {
            "key": "walls",
            "label": "Wall paint",
            "total": 187100,
            "priced": true
          },
          {
            "key": "openings",
            "label": "Doors, windows and carpentry",
            "total": 2211200,
            "priced": true
          }
        ],
        "unpriced": [
          {
            "label": "Reinforced-concrete frame and reinforcement",
            "detail": "Columns, beams, reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
          },
          {
            "label": "Electrical installation",
            "detail": "9 lighting points, 11 sockets and 9 materials sized by the electrical engine; this market has no verified cable or accessory rates"
          },
          {
            "label": "Plumbing",
            "detail": "1 bathroom set sized by the plumbing engine; this market has no verified pipe, fitting or fixture rates"
          }
        ]
      },
      {
        "key": "standard",
        "label": "Standard",
        "pricedTotal": 18543580.75,
        "stages": [
          {
            "key": "btr-site_preparation",
            "label": "Site & Foundation",
            "total": 4125641.05,
            "priced": true
          },
          {
            "key": "btr-ground_floor",
            "label": "Ground Floor",
            "total": 1158827.54,
            "priced": true
          },
          {
            "key": "btr-walls",
            "label": "Wall Construction",
            "total": 3103097.92,
            "priced": true
          },
          {
            "key": "lintels",
            "label": "Lintel casting",
            "total": 84866.76,
            "priced": true
          },
          {
            "key": "btr-roofing",
            "label": "Roofing",
            "total": 1604743,
            "priced": true
          },
          {
            "key": "btr-overhead",
            "label": "Preliminaries, supervision and contingency",
            "total": 2289865.48,
            "priced": true
          },
          {
            "key": "plastering",
            "label": "Plastering",
            "total": 801200,
            "priced": true
          },
          {
            "key": "ceiling",
            "label": "Ceiling",
            "total": 553547,
            "priced": true
          },
          {
            "key": "tiling",
            "label": "Floor tiling",
            "total": 2375992,
            "priced": true
          },
          {
            "key": "plumbing",
            "label": "Plumbing installation",
            "total": null,
            "priced": false
          },
          {
            "key": "electrical",
            "label": "Electrical installation",
            "total": null,
            "priced": false
          },
          {
            "key": "walls",
            "label": "Wall paint",
            "total": 234600,
            "priced": true
          },
          {
            "key": "openings",
            "label": "Doors, windows and carpentry",
            "total": 2211200,
            "priced": true
          }
        ],
        "unpriced": [
          {
            "label": "Reinforced-concrete frame and reinforcement",
            "detail": "Columns, beams, reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
          },
          {
            "label": "Electrical installation",
            "detail": "9 lighting points, 11 sockets and 9 materials sized by the electrical engine; this market has no verified cable or accessory rates"
          },
          {
            "label": "Plumbing",
            "detail": "1 bathroom set sized by the plumbing engine; this market has no verified pipe, fitting or fixture rates"
          }
        ]
      },
      {
        "key": "luxury",
        "label": "Luxury",
        "pricedTotal": 19295580.75,
        "stages": [
          {
            "key": "btr-site_preparation",
            "label": "Site & Foundation",
            "total": 4125641.05,
            "priced": true
          },
          {
            "key": "btr-ground_floor",
            "label": "Ground Floor",
            "total": 1158827.54,
            "priced": true
          },
          {
            "key": "btr-walls",
            "label": "Wall Construction",
            "total": 3103097.92,
            "priced": true
          },
          {
            "key": "lintels",
            "label": "Lintel casting",
            "total": 84866.76,
            "priced": true
          },
          {
            "key": "btr-roofing",
            "label": "Roofing",
            "total": 1604743,
            "priced": true
          },
          {
            "key": "btr-overhead",
            "label": "Preliminaries, supervision and contingency",
            "total": 2289865.48,
            "priced": true
          },
          {
            "key": "plastering",
            "label": "Plastering",
            "total": 801200,
            "priced": true
          },
          {
            "key": "ceiling",
            "label": "Ceiling",
            "total": 1155547,
            "priced": true
          },
          {
            "key": "tiling",
            "label": "Floor tiling",
            "total": 2375992,
            "priced": true
          },
          {
            "key": "plumbing",
            "label": "Plumbing installation",
            "total": null,
            "priced": false
          },
          {
            "key": "electrical",
            "label": "Electrical installation",
            "total": null,
            "priced": false
          },
          {
            "key": "walls",
            "label": "Wall paint",
            "total": 384600,
            "priced": true
          },
          {
            "key": "openings",
            "label": "Doors, windows and carpentry",
            "total": 2211200,
            "priced": true
          }
        ],
        "unpriced": [
          {
            "label": "Reinforced-concrete frame and reinforcement",
            "detail": "Columns, beams, reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
          },
          {
            "label": "Electrical installation",
            "detail": "9 lighting points, 11 sockets and 9 materials sized by the electrical engine; this market has no verified cable or accessory rates"
          },
          {
            "label": "Plumbing",
            "detail": "1 bathroom set sized by the plumbing engine; this market has no verified pipe, fitting or fixture rates"
          }
        ]
      }
    ]
  },
  "tiers": [
    {
      "key": "economy",
      "label": "Economy",
      "note": "PVC ceiling panels on wall angles, alkali-resistant primer, and two coats of economy acrylic emulsion. No cornice, no decorative trim.",
      "total": 4267470,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 3749323
        },
        {
          "key": "ceiling",
          "label": "Ceiling",
          "total": 331047
        },
        {
          "key": "walls",
          "label": "Wall paint",
          "total": 187100
        }
      ]
    },
    {
      "key": "standard",
      "label": "Standard",
      "note": "Gypsum board ceiling on main and furring channels, screwed and jointed, cornice at the wall line, alkali-resistant primer plus two coats of FRELUX Matt paint on the walls. Paint coverage is an estimate and must be confirmed with the product data sheet.",
      "total": 4537470,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 3749323
        },
        {
          "key": "ceiling",
          "label": "Ceiling",
          "total": 553547
        },
        {
          "key": "walls",
          "label": "Wall paint",
          "total": 234600
        }
      ]
    },
    {
      "key": "luxury",
      "label": "Luxury",
      "note": "The standard ceiling plus light troughs and ceiling roses, with two coats of FRELUX Satin paint on the walls. Paint coverage is an estimate and must be confirmed with the product data sheet.",
      "total": 5289470,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 3749323
        },
        {
          "key": "ceiling",
          "label": "Ceiling",
          "total": 1155547
        },
        {
          "key": "walls",
          "label": "Wall paint",
          "total": 384600
        }
      ]
    }
  ]
};

export const HOME_SAMPLES_HTML = "<h2>What a 2 bedroom bungalow costs: worked examples</h2>\n<p>2 Bedroom Bungalow (8 rooms, 255.57 m² walls, 76.89 m² floor), costed stage by stage by the same engines.</p>\n<h3>Sample 1: whole-building reference estimate (priced stages only)</h3>\n<p>It prices the whole building: foundation, ground floor, walls and roof (₦12,282,175), plastering (₦801,200), ceiling, tiling, plumbing, wiring, paint. Plumbing and electrical are sized by their engines and stay out of the priced total: this market has no verified pipe or cable rates.</p>\n<table><caption>Bill of quantities by stage, NGN, three finish tiers</caption><thead><tr><th scope=\"col\">Stage</th><th scope=\"col\">Economy</th><th scope=\"col\">Standard</th><th scope=\"col\">Luxury</th></tr></thead><tbody><tr><th scope=\"row\">Site &amp; Foundation</th><td>₦4,125,641</td><td>₦4,125,641</td><td>₦4,125,641</td></tr><tr><th scope=\"row\">Ground Floor</th><td>₦1,158,828</td><td>₦1,158,828</td><td>₦1,158,828</td></tr><tr><th scope=\"row\">Wall Construction</th><td>₦3,103,098</td><td>₦3,103,098</td><td>₦3,103,098</td></tr><tr><th scope=\"row\">Lintel casting</th><td>₦84,867</td><td>₦84,867</td><td>₦84,867</td></tr><tr><th scope=\"row\">Roofing</th><td>₦1,604,743</td><td>₦1,604,743</td><td>₦1,604,743</td></tr><tr><th scope=\"row\">Preliminaries, supervision and contingency</th><td>₦2,289,865</td><td>₦2,289,865</td><td>₦2,289,865</td></tr><tr><th scope=\"row\">Plastering</th><td>₦801,200</td><td>₦801,200</td><td>₦801,200</td></tr><tr><th scope=\"row\">Ceiling</th><td>₦331,047</td><td>₦553,547</td><td>₦1,155,547</td></tr><tr><th scope=\"row\">Floor tiling</th><td>₦2,375,992</td><td>₦2,375,992</td><td>₦2,375,992</td></tr><tr><th scope=\"row\">Plumbing installation</th><td>rate required</td><td>rate required</td><td>rate required</td></tr><tr><th scope=\"row\">Electrical installation</th><td>rate required</td><td>rate required</td><td>rate required</td></tr><tr><th scope=\"row\">Wall paint</th><td>₦187,100</td><td>₦234,600</td><td>₦384,600</td></tr><tr><th scope=\"row\">Doors, windows and carpentry</th><td>₦2,211,200</td><td>₦2,211,200</td><td>₦2,211,200</td></tr></tbody></table>\n<p>Priced-stage totals only: Economy ₦18,273,581, Standard ₦18,543,581, Luxury ₦19,295,581.</p>\n<h3>Sample 2: masonry and blockwork for the same bungalow</h3>\n<p>9-inch Hollow Sandcrete Block (450x225x225mm): 2,483 blocks at 9.25 per m² of wall (10 mm joint, 5% waste), 29 bags of cement and 5.02 m³ of sand, ₦2,454,320.</p>\n<h3>Sample 3: POP ceiling over 76.89 m²</h3>\n<p>38 gypsum boards with channels, screws, cornice and labour, ₦553,547 for the standard ceiling.</p>\n<h3>Sample 4: paint for the same walls</h3>\n<p>Paint takeoff: 255.57 m², two coats, assumed coverage 10 m²/L: 51.1 L, or 3 × 20 L pails.</p>\n<p><small>Quantities are engine estimates, not a quotation. FRELUX Matt (20 L, ₦50,000) and Satin (20 L, ₦100,000) prices were supplied by the owner and are not independently verified; paint coverage is an assumption. Missing rates or engineering quantities are not estimated. Confirm sizes and rates with your supplier before ordering.</small></p>";

export const HOME_PRICE_STRIP_HTML = "<h2>Current building material prices in Nigeria</h2>\n<p>Verified retail prices, each with the date it was checked (production catalog 2026-10-13).</p>\n<table><caption>Headline material prices, Nigeria</caption>\n<thead><tr><th scope=\"col\">Material</th><th scope=\"col\">Price</th><th scope=\"col\">Basis</th><th scope=\"col\">Verified</th></tr></thead>\n<tbody><tr><th scope=\"row\">Cement</th><td>NGN 12,500</td><td>per bag</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Block</th><td>NGN 800</td><td>per unit</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Reinforcement bar, 12 mm</th><td>NGN 10,500</td><td>per length</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Roofing sheet</th><td>NGN 9,800</td><td>per sheet</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Sharp sand</th><td>NGN 1,000</td><td>per load</td><td>2026-08-22</td></tr><tr><th scope=\"row\">Granite</th><td>NGN 30,000</td><td>per load</td><td>2026-10-10</td></tr></tbody></table>\n<p><a href=\"/material-price-index\">Full price list by city</a>.</p>";

export const HOME_COST_TABLE_HTML = "<h2>How much does building cost in Nigeria?</h2>\n<table><caption>Building cost by house type, Nigeria</caption>\n<thead><tr><th scope=\"col\">Building type</th><th scope=\"col\">Economy</th><th scope=\"col\">Standard</th></tr></thead>\n<tbody><tr><th scope=\"row\">2 Bedroom Flat</th><td>NGN 11,587,360 to NGN 13,735,719</td><td>NGN 11,783,160 to NGN 13,931,519</td></tr><tr><th scope=\"row\">3 Bedroom Bungalow</th><td>NGN 20,300,282 to NGN 22,719,403</td><td>NGN 20,669,132 to NGN 23,088,253</td></tr><tr><th scope=\"row\">4 Bedroom Bungalow</th><td>NGN 24,175,919 to NGN 26,717,775</td><td>NGN 24,578,669 to NGN 27,120,525</td></tr><tr><th scope=\"row\">4 Bedroom Duplex</th><td>NGN 24,088,107 to NGN 26,590,728</td><td>NGN 24,548,407 to NGN 27,051,028</td></tr></tbody></table>\n<p>Range: trades only at the low end, full project cost with supervision and contingency at the high end.</p>";
