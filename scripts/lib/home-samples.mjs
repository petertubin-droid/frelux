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
      "widthM": 8.2,
      "storeys": 1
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
        "pricedTotal": 18491697.75,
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
            "total": 1105912,
            "priced": true
          },
          {
            "key": "plumbing",
            "label": "Plumbing installation",
            "total": 469268,
            "priced": true
          },
          {
            "key": "electrical",
            "label": "Electrical installation",
            "total": 1213329,
            "priced": true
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
            "total": 2016800,
            "priced": true
          }
        ],
        "unpriced": [
          {
            "label": "Reinforced-concrete frame and reinforcement",
            "detail": "Columns, beams, reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
          }
        ]
      },
      {
        "key": "standard",
        "label": "Standard",
        "pricedTotal": 19623617.75,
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
            "total": 1423432,
            "priced": true
          },
          {
            "key": "plumbing",
            "label": "Plumbing installation",
            "total": 469268,
            "priced": true
          },
          {
            "key": "electrical",
            "label": "Electrical installation",
            "total": 1213329,
            "priced": true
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
            "total": 2561200,
            "priced": true
          }
        ],
        "unpriced": [
          {
            "label": "Reinforced-concrete frame and reinforcement",
            "detail": "Columns, beams, reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
          }
        ]
      },
      {
        "key": "luxury",
        "label": "Luxury",
        "pricedTotal": 22760977.75,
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
            "total": 469268,
            "priced": true
          },
          {
            "key": "electrical",
            "label": "Electrical installation",
            "total": 1213329,
            "priced": true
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
            "total": 3994000,
            "priced": true
          }
        ],
        "unpriced": [
          {
            "label": "Reinforced-concrete frame and reinforcement",
            "detail": "Columns, beams, reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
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

export const HOME_SAMPLES_HTML = "<h2>What a 2 bedroom bungalow costs: worked examples</h2>\n<p>2 Bedroom Bungalow (8 rooms, 255.57 m² walls, 76.89 m² floor), costed stage by stage by the same engines.</p>\n<h3>Sample 1: full building, ground floor to roof</h3>\n<p>Every stage of the same bungalow, priced: site and foundation, ground floor, walls, lintels, roof, preliminaries and contingency, plastering, ceiling, floor tiling, plumbing, electrical, paint, doors and windows. Structure to roof ₦12,282,175, plastering ₦801,200, and the services from the Buildocrat Nigeria rate book dated 25 November 2026, whose installed rates already include material, waste and the tradesman's labour.</p>\n<table><caption>Full building cost, NGN, three finish tiers</caption><thead><tr><th scope=\"col\">Finish</th><th scope=\"col\">Total</th><th scope=\"col\">Per m²</th></tr></thead><tbody><tr><th scope=\"row\">Economy</th><td>₦18,491,698</td><td>₦240,495</td></tr><tr><th scope=\"row\">Standard</th><td>₦19,623,618</td><td>₦255,217</td></tr><tr><th scope=\"row\">Luxury</th><td>₦22,760,978</td><td>₦296,020</td></tr></tbody></table>\n<table><caption>Bill of quantities by stage, NGN, three finish tiers</caption><thead><tr><th scope=\"col\">Stage</th><th scope=\"col\">Economy</th><th scope=\"col\">Standard</th><th scope=\"col\">Luxury</th></tr></thead><tbody><tr><th scope=\"row\">Site &amp; Foundation</th><td>₦4,125,641</td><td>₦4,125,641</td><td>₦4,125,641</td></tr><tr><th scope=\"row\">Ground Floor</th><td>₦1,158,828</td><td>₦1,158,828</td><td>₦1,158,828</td></tr><tr><th scope=\"row\">Wall Construction</th><td>₦3,103,098</td><td>₦3,103,098</td><td>₦3,103,098</td></tr><tr><th scope=\"row\">Lintel casting</th><td>₦84,867</td><td>₦84,867</td><td>₦84,867</td></tr><tr><th scope=\"row\">Roofing</th><td>₦1,604,743</td><td>₦1,604,743</td><td>₦1,604,743</td></tr><tr><th scope=\"row\">Preliminaries, supervision and contingency</th><td>₦2,289,865</td><td>₦2,289,865</td><td>₦2,289,865</td></tr><tr><th scope=\"row\">Plastering</th><td>₦801,200</td><td>₦801,200</td><td>₦801,200</td></tr><tr><th scope=\"row\">Ceiling</th><td>₦331,047</td><td>₦553,547</td><td>₦1,155,547</td></tr><tr><th scope=\"row\">Floor tiling</th><td>₦1,105,912</td><td>₦1,423,432</td><td>₦2,375,992</td></tr><tr><th scope=\"row\">Plumbing installation</th><td>₦469,268</td><td>₦469,268</td><td>₦469,268</td></tr><tr><th scope=\"row\">Electrical installation</th><td>₦1,213,329</td><td>₦1,213,329</td><td>₦1,213,329</td></tr><tr><th scope=\"row\">Wall paint</th><td>₦187,100</td><td>₦234,600</td><td>₦384,600</td></tr><tr><th scope=\"row\">Doors, windows and carpentry</th><td>₦2,016,800</td><td>₦2,561,200</td><td>₦3,994,000</td></tr></tbody></table>\n<p>Every stage is priced. The one package still out is the engineer-designed structural frame and reinforcement, which needs a project schedule rather than a market rate.</p>\n<h3>Sample 2: masonry and blockwork for the same bungalow</h3>\n<p>9-inch Hollow Sandcrete Block (450x225x225mm): 2,483 blocks at 9.25 per m² of wall (10 mm joint, 5% waste), 29 bags of cement and 5.02 m³ of sand, ₦2,454,320.</p>\n<h3>Sample 3: POP ceiling over 76.89 m²</h3>\n<p>38 gypsum boards with channels, screws, cornice and labour, ₦553,547 for the standard ceiling.</p>\n<h3>Sample 4: paint for the same walls</h3>\n<p>Paint takeoff: 255.57 m², two coats, assumed coverage 10 m²/L: 51.1 L, or 3 × 20 L pails.</p>\n<p><small>Quantities are engine estimates, not a quotation. FRELUX Matt (20 L, ₦50,000) and Satin (20 L, ₦100,000) prices were supplied by the owner and are not independently verified; paint coverage is an assumption. Missing rates or engineering quantities are not estimated. Confirm sizes and rates with your supplier before ordering.</small></p>";

export const HOME_PRICE_STRIP_HTML = "<h2>Current building material prices in Nigeria</h2>\n<p>Verified retail prices, each with the date it was checked (production catalog 2026-10-13).</p>\n<table><caption>Headline material prices, Nigeria</caption>\n<thead><tr><th scope=\"col\">Material</th><th scope=\"col\">Price</th><th scope=\"col\">Basis</th><th scope=\"col\">Verified</th></tr></thead>\n<tbody><tr><th scope=\"row\">Cement</th><td>₦12,500</td><td>per bag</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Block</th><td>₦800</td><td>per unit</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Reinforcement bar, 12 mm</th><td>₦10,500</td><td>per length</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Roofing sheet</th><td>₦9,800</td><td>per sheet</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Sharp sand</th><td>₦21,000</td><td>per m³</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Granite</th><td>₦30,000</td><td>per m³</td><td>2026-10-10</td></tr></tbody></table>\n<p><a href=\"/material-price-index\">Full price list by city</a>.</p>";

export const HOME_COST_TABLE_HTML = "<h2>How much does building cost in Nigeria?</h2>\n<table><caption>Building cost by house type, Nigeria</caption>\n<thead><tr><th scope=\"col\">Building type</th><th scope=\"col\">Economy</th><th scope=\"col\">Standard</th><th scope=\"col\">Luxury</th></tr></thead>\n<tbody><tr><th scope=\"row\">2 Bedroom Bungalow</th><td>₦18,491,698</td><td>₦19,623,618</td><td>₦22,760,978</td></tr><tr><th scope=\"row\">2 Bedroom Flat</th><td>₦14,171,383</td><td>₦15,090,143</td><td>₦17,432,823</td></tr><tr><th scope=\"row\">3 Bedroom Bungalow</th><td>₦23,051,069</td><td>₦24,437,359</td><td>₦28,547,479</td></tr><tr><th scope=\"row\">4 Bedroom Bungalow</th><td>₦27,265,230</td><td>₦28,799,180</td><td>₦33,686,380</td></tr><tr><th scope=\"row\">4 Bedroom Duplex <small>(excludes suspended floor slab and staircase)</small></th><td>₦24,005,396</td><td>₦25,642,256</td><td>₦30,778,036</td></tr></tbody></table>\n<p>Each figure is the full project cost: materials, labour, preliminaries, supervision and 5% contingency, before land, approvals, external works and the engineer-designed structural frame. The tiers differ by the products they buy: floor tiles, doors, windows, ceiling and paint.</p>";
