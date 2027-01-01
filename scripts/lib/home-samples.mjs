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
    "rooms": 10,
    "wallHeightM": 3,
    "wallAreaM2": 292.59,
    "grossWallAreaM2": 329.4,
    "openingsAreaM2": 36.81,
    "floorAreaM2": 83.73,
    "perimeterM": 109.8
  },
  "blockwork": {
    "blockName": "9-inch Hollow Sandcrete Block (450x225x225mm)",
    "blocks": 1753,
    "blocksPerM2": 9.13,
    "cementBags": 25,
    "sandM3": 4.31,
    "mortarMix": "1:5",
    "cost": 1805410
  },
  "floor": {
    "hardcoreM3": 16.484,
    "blindingM3": 4.396,
    "slabM3": 8.373,
    "cementBags": 56,
    "sandM3": 8.264,
    "graniteM3": 7.737,
    "cost": 1402366
  },
  "ceiling": {
    "areaM2": 83.73,
    "system": "pop",
    "headline": {
      "label": "POP cement",
      "quantity": 10,
      "unit": "bags"
    },
    "boards": 0,
    "cost": 551379
  },
  "paint": {
    "litres": 58.5,
    "pails": 3,
    "areaM2": 292.59
  },
  "full": {
    "building": {
      "presetId": "wa-2br-bungalow",
      "label": "2 Bedroom Bungalow",
      "rooms": 10,
      "wallHeightM": 3,
      "wallAreaM2": 292.59,
      "grossWallAreaM2": 329.4,
      "openingsAreaM2": 36.81,
      "floorAreaM2": 83.73,
      "perimeterM": 109.8,
      "lengthM": 9.8,
      "widthM": 8.5,
      "storeys": 1
    },
    "structure": {
      "materialsTotal": 9202706.31,
      "labourTotal": 3435115.17,
      "contingency": 631891.07,
      "grandTotal": 13123388.82,
      "stages": [
        {
          "label": "Site & Foundation",
          "materials": 3144680.32,
          "labour": 704221.55,
          "total": 3848901.87
        },
        {
          "label": "Ground Floor",
          "materials": 937673.48,
          "labour": 80439,
          "total": 1018112.48
        },
        {
          "label": "Wall Construction",
          "materials": 1922207.02,
          "labour": 345066.72,
          "total": 2267273.74
        },
        {
          "label": "Structural Frame (assumed, no engineer's schedule)",
          "materials": 1055873.35,
          "labour": 441334.5,
          "total": 1497207.85
        },
        {
          "label": "Roofing",
          "materials": 2142272.14,
          "labour": 681300,
          "total": 2823572.14
        }
      ],
      "priceDate": "2026-10-10",
      "priceSource": "FRELUX reference prices, Nigerian market (edit in Step 8; verify before ordering)"
    },
    "plastering": {
      "areaM2": 585.18,
      "cementBags": 60,
      "sandM3": 8.24,
      "cost": 923040
    },
    "openings": {
      "doors": 9,
      "windows": 11,
      "areaM2": 36.81
    },
    "tiers": [
      {
        "key": "economy",
        "label": "Economy",
        "pricedTotal": 21140004.46,
        "stages": [
          {
            "key": "btr-site_preparation",
            "label": "Site & Foundation",
            "total": 3848901.87,
            "priced": true
          },
          {
            "key": "btr-ground_floor",
            "label": "Ground Floor",
            "total": 1018112.48,
            "priced": true
          },
          {
            "key": "btr-walls",
            "label": "Wall Construction",
            "total": 2120950,
            "priced": true
          },
          {
            "key": "btr-structural_frame",
            "label": "Structural Frame (assumed, no engineer's schedule)",
            "total": 1497207.85,
            "priced": true
          },
          {
            "key": "lintels",
            "label": "Lintel casting",
            "total": 339907.64,
            "priced": true
          },
          {
            "key": "btr-roofing",
            "label": "Roofing",
            "total": 2823572.14,
            "priced": true
          },
          {
            "key": "btr-overhead",
            "label": "Preliminaries, supervision and contingency",
            "total": 1814644.48,
            "priced": true
          },
          {
            "key": "plastering",
            "label": "Plastering",
            "total": 923040,
            "priced": true
          },
          {
            "key": "ceiling",
            "label": "Ceiling",
            "total": 363579,
            "priced": true
          },
          {
            "key": "tiling",
            "label": "Floor tiling",
            "total": 1211504,
            "priced": true
          },
          {
            "key": "plumbing",
            "label": "Plumbing installation",
            "total": 1094456,
            "priced": true
          },
          {
            "key": "electrical",
            "label": "Electrical installation",
            "total": 1369829,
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
            "total": 2527200,
            "priced": true
          }
        ],
        "unpriced": [
          {
            "label": "Reinforced-concrete frame and reinforcement",
            "detail": "Columns, beams other than the lintels, their reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
          }
        ]
      },
      {
        "key": "standard",
        "label": "Standard",
        "pricedTotal": 22310664.46,
        "stages": [
          {
            "key": "btr-site_preparation",
            "label": "Site & Foundation",
            "total": 3848901.87,
            "priced": true
          },
          {
            "key": "btr-ground_floor",
            "label": "Ground Floor",
            "total": 1018112.48,
            "priced": true
          },
          {
            "key": "btr-walls",
            "label": "Wall Construction",
            "total": 2120950,
            "priced": true
          },
          {
            "key": "btr-structural_frame",
            "label": "Structural Frame (assumed, no engineer's schedule)",
            "total": 1497207.85,
            "priced": true
          },
          {
            "key": "lintels",
            "label": "Lintel casting",
            "total": 339907.64,
            "priced": true
          },
          {
            "key": "btr-roofing",
            "label": "Roofing",
            "total": 2823572.14,
            "priced": true
          },
          {
            "key": "btr-overhead",
            "label": "Preliminaries, supervision and contingency",
            "total": 1814644.48,
            "priced": true
          },
          {
            "key": "plastering",
            "label": "Plastering",
            "total": 923040,
            "priced": true
          },
          {
            "key": "ceiling",
            "label": "Ceiling",
            "total": 551379,
            "priced": true
          },
          {
            "key": "tiling",
            "label": "Floor tiling",
            "total": 1559264,
            "priced": true
          },
          {
            "key": "plumbing",
            "label": "Plumbing installation",
            "total": 1094456,
            "priced": true
          },
          {
            "key": "electrical",
            "label": "Electrical installation",
            "total": 1369829,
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
            "total": 3114800,
            "priced": true
          }
        ],
        "unpriced": [
          {
            "label": "Reinforced-concrete frame and reinforcement",
            "detail": "Columns, beams other than the lintels, their reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
          }
        ]
      },
      {
        "key": "luxury",
        "label": "Luxury",
        "pricedTotal": 25917144.46,
        "stages": [
          {
            "key": "btr-site_preparation",
            "label": "Site & Foundation",
            "total": 3848901.87,
            "priced": true
          },
          {
            "key": "btr-ground_floor",
            "label": "Ground Floor",
            "total": 1018112.48,
            "priced": true
          },
          {
            "key": "btr-walls",
            "label": "Wall Construction",
            "total": 2120950,
            "priced": true
          },
          {
            "key": "btr-structural_frame",
            "label": "Structural Frame (assumed, no engineer's schedule)",
            "total": 1497207.85,
            "priced": true
          },
          {
            "key": "lintels",
            "label": "Lintel casting",
            "total": 339907.64,
            "priced": true
          },
          {
            "key": "btr-roofing",
            "label": "Roofing",
            "total": 2823572.14,
            "priced": true
          },
          {
            "key": "btr-overhead",
            "label": "Preliminaries, supervision and contingency",
            "total": 1814644.48,
            "priced": true
          },
          {
            "key": "plastering",
            "label": "Plastering",
            "total": 923040,
            "priced": true
          },
          {
            "key": "ceiling",
            "label": "Ceiling",
            "total": 1133379,
            "priced": true
          },
          {
            "key": "tiling",
            "label": "Floor tiling",
            "total": 2602544,
            "priced": true
          },
          {
            "key": "plumbing",
            "label": "Plumbing installation",
            "total": 1094456,
            "priced": true
          },
          {
            "key": "electrical",
            "label": "Electrical installation",
            "total": 1369829,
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
            "total": 4946000,
            "priced": true
          }
        ],
        "unpriced": [
          {
            "label": "Reinforced-concrete frame and reinforcement",
            "detail": "Columns, beams other than the lintels, their reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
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
      "total": 3758455,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 3207776
        },
        {
          "key": "ceiling",
          "label": "Ceiling",
          "total": 363579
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
      "note": "POP (plaster of Paris) ceiling on main and furring channels, skimmed with gypsum powder, cornice at the wall line, alkali-resistant primer plus two coats of FRELUX Matt paint on the walls. Paint coverage is an estimate and must be confirmed with the product data sheet.",
      "total": 3993755,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 3207776
        },
        {
          "key": "ceiling",
          "label": "Ceiling",
          "total": 551379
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
      "note": "The standard POP ceiling plus light troughs and ceiling roses, with two coats of FRELUX Satin paint on the walls. Paint coverage is an estimate and must be confirmed with the product data sheet.",
      "total": 4725755,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 3207776
        },
        {
          "key": "ceiling",
          "label": "Ceiling",
          "total": 1133379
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

export const HOME_PLAN_PRESETS_HTML = "<h2>Start from a building plan, then price it</h2><p>Each plan is a full room schedule the estimators read directly, so opening one loads the same building the takeoff prices. <a href=\"/design-plans/\">Compare every plan on the site</a>, or <a href=\"/plan-studio/\">open the Plan Studio</a> to change a room, a wall or a dimension, or draw one from nothing.</p><ul><li><a href=\"/build-to-roof-estimator?plan=1br-bungalow-standard-a&amp;type=1br-bungalow\">1 Bedroom Bungalow: Standard A · Standard family home</a> - 89.7 m2, 8 rooms, 1 bedroom, 1 storey.</li><li><a href=\"/build-to-roof-estimator?plan=2br-bungalow-standard-a&amp;type=2br-bungalow\">2 Bedroom Bungalow: Standard A · Ante-room plan</a> - 135.8 m2, 12 rooms, 2 bedrooms, 1 storey.</li><li><a href=\"/build-to-roof-estimator?plan=3br-bungalow-standard-a&amp;type=3br-bungalow\">3 Bedroom Bungalow: Standard A · Ante-room plan</a> - 206.1 m2, 14 rooms, 3 bedrooms, 1 storey.</li></ul><h2>Draw your own plan in Plan Studio</h2><p><a href=\"/plan-studio/\">Plan Studio</a> is a free drafting board: draw rooms on a 50 mm grid, add floors, place doors and windows on the walls, and check the building against your plot and setbacks. The floor area, wall area and block count are measured as you draw, and the cost is shown where your market has reference prices. No drawing yet? <a href=\"/floor-plan-ocr/\">Read the rooms off a photo of a plan</a> and open them in the studio.</p>";

export const HOME_PLAN_PRESETS = [
  {
    "id": "1br-bungalow-standard-a",
    "typeKey": "1br-bungalow",
    "typeLabel": "1 Bedroom Bungalow",
    "name": "Standard A · Standard family home",
    "summary": "11 spaces over 89.69 m², central corridor, pitched hip roof",
    "tier": "standard",
    "bedrooms": 1,
    "floorAreaM2": 89.69,
    "roomCount": 8,
    "storeys": 1,
    "href": "/build-to-roof-estimator?plan=1br-bungalow-standard-a&type=1br-bungalow"
  },
  {
    "id": "2br-bungalow-standard-a",
    "typeKey": "2br-bungalow",
    "typeLabel": "2 Bedroom Bungalow",
    "name": "Standard A · Ante-room plan",
    "summary": "16 spaces over 135.84 m², drawn reference layout, pitched hip roof",
    "tier": "standard",
    "bedrooms": 2,
    "floorAreaM2": 135.84,
    "roomCount": 12,
    "storeys": 1,
    "href": "/build-to-roof-estimator?plan=2br-bungalow-standard-a&type=2br-bungalow"
  },
  {
    "id": "3br-bungalow-standard-a",
    "typeKey": "3br-bungalow",
    "typeLabel": "3 Bedroom Bungalow",
    "name": "Standard A · Ante-room plan",
    "summary": "18 spaces over 206.14 m², drawn reference layout, pitched hip roof",
    "tier": "standard",
    "bedrooms": 3,
    "floorAreaM2": 206.14,
    "roomCount": 14,
    "storeys": 1,
    "href": "/build-to-roof-estimator?plan=3br-bungalow-standard-a&type=3br-bungalow"
  }
];

export const HOME_SAMPLES_HTML = "<h2>What a 2 bedroom bungalow costs: worked examples</h2>\n<p>2 Bedroom Bungalow (10 rooms, 292.59 m² walls, 83.73 m² floor), costed stage by stage by the same engines.</p>\n<h3>Sample 1: full building, ground floor to roof</h3>\n<p>Every stage of the same bungalow, priced: site and foundation, ground floor, walls, lintels, roof, preliminaries and contingency, plastering, ceiling, floor tiling, plumbing, electrical, paint, doors and windows. Structure to roof ₦13,123,389, plastering ₦923,040, and the services from the Buildocrat Nigeria rate book dated 25 November 2026, whose installed rates already include material, waste and the tradesman's labour.</p>\n<table><caption>Full building cost, NGN, three finish tiers</caption><thead><tr><th scope=\"col\">Finish</th><th scope=\"col\">Total</th><th scope=\"col\">Per m²</th></tr></thead><tbody><tr><th scope=\"row\">Economy</th><td>₦21,140,004</td><td>₦252,478</td></tr><tr><th scope=\"row\">Standard</th><td>₦22,310,664</td><td>₦266,460</td></tr><tr><th scope=\"row\">Luxury</th><td>₦25,917,144</td><td>₦309,532</td></tr></tbody></table>\n<table><caption>Bill of quantities by stage, NGN, three finish tiers</caption><thead><tr><th scope=\"col\">Stage</th><th scope=\"col\">Economy</th><th scope=\"col\">Standard</th><th scope=\"col\">Luxury</th></tr></thead><tbody><tr><th scope=\"row\">Site &amp; Foundation</th><td>₦3,848,902</td><td>₦3,848,902</td><td>₦3,848,902</td></tr><tr><th scope=\"row\">Ground Floor</th><td>₦1,018,112</td><td>₦1,018,112</td><td>₦1,018,112</td></tr><tr><th scope=\"row\">Wall Construction</th><td>₦2,120,950</td><td>₦2,120,950</td><td>₦2,120,950</td></tr><tr><th scope=\"row\">Structural Frame (assumed, no engineer's schedule)</th><td>₦1,497,208</td><td>₦1,497,208</td><td>₦1,497,208</td></tr><tr><th scope=\"row\">Lintel casting</th><td>₦339,908</td><td>₦339,908</td><td>₦339,908</td></tr><tr><th scope=\"row\">Roofing</th><td>₦2,823,572</td><td>₦2,823,572</td><td>₦2,823,572</td></tr><tr><th scope=\"row\">Preliminaries, supervision and contingency</th><td>₦1,814,644</td><td>₦1,814,644</td><td>₦1,814,644</td></tr><tr><th scope=\"row\">Plastering</th><td>₦923,040</td><td>₦923,040</td><td>₦923,040</td></tr><tr><th scope=\"row\">Ceiling</th><td>₦363,579</td><td>₦551,379</td><td>₦1,133,379</td></tr><tr><th scope=\"row\">Floor tiling</th><td>₦1,211,504</td><td>₦1,559,264</td><td>₦2,602,544</td></tr><tr><th scope=\"row\">Plumbing installation</th><td>₦1,094,456</td><td>₦1,094,456</td><td>₦1,094,456</td></tr><tr><th scope=\"row\">Electrical installation</th><td>₦1,369,829</td><td>₦1,369,829</td><td>₦1,369,829</td></tr><tr><th scope=\"row\">Wall paint</th><td>₦187,100</td><td>₦234,600</td><td>₦384,600</td></tr><tr><th scope=\"row\">Doors, windows and carpentry</th><td>₦2,527,200</td><td>₦3,114,800</td><td>₦4,946,000</td></tr></tbody></table>\n<p>Every stage is priced. The one package still out is the engineer-designed structural frame and reinforcement, which needs a project schedule rather than a market rate.</p>\n<h3>Sample 2: masonry and blockwork for the same bungalow</h3>\n<p>9-inch Hollow Sandcrete Block (450x225x225mm): 1,753 blocks at 9.13 per m² of wall (10 mm joint, 5% waste), 25 bags of cement and 4.31 m³ of sand, ₦1,805,410.</p>\n<h3>Sample 3: POP ceiling over 83.73 m²</h3>\n<p>10 bags of POP cement with channels, cornice and labour, ₦551,379 for the standard ceiling.</p>\n<h3>Sample 4: paint for the same walls</h3>\n<p>Paint takeoff: 292.59 m², two coats, assumed coverage 10 m²/L: 58.5 L, or 3 × 20 L pails.</p>\n<p><small>Quantities are engine estimates, not a quotation. FRELUX Matt (20 L, ₦50,000) and Satin (20 L, ₦100,000) prices were supplied by the owner and are not independently verified; paint coverage is an assumption. Missing rates or engineering quantities are not estimated. Confirm sizes and rates with your supplier before ordering.</small></p>";

export const HOME_PRICE_STRIP_HTML = "<h2>Current building material prices in Nigeria</h2>\n<p>Verified retail prices, each with the date it was checked (production catalog 2026-10-13).</p>\n<table><caption>Headline material prices, Nigeria</caption>\n<thead><tr><th scope=\"col\">Material</th><th scope=\"col\">Price</th><th scope=\"col\">Basis</th><th scope=\"col\">Verified</th></tr></thead>\n<tbody><tr><th scope=\"row\">Cement</th><td>₦12,500</td><td>per bag</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Block</th><td>₦800</td><td>per unit</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Reinforcement bar, 12 mm</th><td>₦10,500</td><td>per length</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Roofing sheet</th><td>₦9,800</td><td>per sheet</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Sharp sand</th><td>₦21,000</td><td>per m³</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Granite</th><td>₦30,000</td><td>per m³</td><td>2026-10-10</td></tr><tr><th scope=\"row\">POP cement</th><td>₦8,500</td><td>per 25 kg bag</td><td>2026-12-05</td></tr><tr><th scope=\"row\">Polystyrene ceiling board</th><td>₦11,500</td><td>per 1.2 x 2.4 m board</td><td>2026-12-05</td></tr></tbody></table>\n<p><a href=\"/material-price-index\">Full price list by city</a>.</p>";

export const HOME_COST_TABLE_HTML = "<h2>How much does building cost in Nigeria?</h2>\n<table><caption>Building cost by house type, Nigeria</caption>\n<thead><tr><th scope=\"col\">Building type</th><th scope=\"col\">Economy</th><th scope=\"col\">Standard</th><th scope=\"col\">Luxury</th></tr></thead>\n<tbody><tr><th scope=\"row\"><a href=\"/building-types/2br-bungalow/\">2 Bedroom Bungalow</a></th><td>₦21,140,004</td><td>₦22,310,664</td><td>₦25,917,144</td></tr><tr><th scope=\"row\"><a href=\"/building-types/1br-apartment/\">Mini Flat (Self-Contained)</a></th><td>₦8,155,795</td><td>₦8,726,115</td><td>₦9,675,875</td></tr><tr><th scope=\"row\"><a href=\"/building-types/2br-apartment/\">2 Bedroom Flat</a></th><td>₦16,774,785</td><td>₦17,778,005</td><td>₦20,620,565</td></tr><tr><th scope=\"row\"><a href=\"/building-types/3br-bungalow/\">3 Bedroom Bungalow</a></th><td>₦25,599,212</td><td>₦26,999,242</td><td>₦31,561,482</td></tr><tr><th scope=\"row\"><a href=\"/building-types/3br-duplex/\">3 Bedroom Duplex</a></th><td>₦30,029,958</td><td>₦31,505,528</td><td>₦36,186,888</td></tr><tr><th scope=\"row\"><a href=\"/building-types/4br-bungalow/\">4 Bedroom Bungalow</a></th><td>₦31,358,811</td><td>₦32,987,481</td><td>₦38,525,641</td></tr><tr><th scope=\"row\"><a href=\"/building-types/4br-duplex/\">4 Bedroom Duplex</a></th><td>₦33,526,256</td><td>₦35,182,856</td><td>₦40,795,256</td></tr></tbody></table>\n<p>Each figure is the full project cost: materials, labour, preliminaries, supervision and 5% contingency, before land, approvals, external works and the engineer-designed structural frame. The tiers differ by the products they buy: floor tiles, doors, windows, ceiling and paint.</p>";
