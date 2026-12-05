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
    "blocks": 2842,
    "blocksPerM2": 9.25,
    "cementBags": 34,
    "sandM3": 5.75,
    "mortarMix": "1:5",
    "cost": 2819350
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
      "lengthM": 9.9,
      "widthM": 8.5,
      "storeys": 1
    },
    "structure": {
      "materialsTotal": 9054117.23,
      "labourTotal": 3940596.15,
      "contingency": 649735.67,
      "grandTotal": 13388857.61,
      "stages": [
        {
          "label": "Site & Foundation",
          "materials": 3785783.29,
          "labour": 921914.68,
          "total": 4707697.97
        },
        {
          "label": "Ground Floor",
          "materials": 1164104.47,
          "labour": 100980,
          "total": 1265084.47
        },
        {
          "label": "Wall Construction",
          "materials": 3061279.97,
          "labour": 525221.47,
          "total": 3586501.44
        },
        {
          "label": "Structural Frame",
          "materials": 0,
          "labour": 0,
          "total": 0
        },
        {
          "label": "Roofing",
          "materials": 1042949.5,
          "labour": 687480,
          "total": 1730429.5
        }
      ],
      "priceDate": "2026-12-05",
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
        "pricedTotal": 21171333.25,
        "stages": [
          {
            "key": "btr-site_preparation",
            "label": "Site & Foundation",
            "total": 4707697.97,
            "priced": true
          },
          {
            "key": "btr-ground_floor",
            "label": "Ground Floor",
            "total": 1265084.47,
            "priced": true
          },
          {
            "key": "btr-walls",
            "label": "Wall Construction",
            "total": 3330910,
            "priced": true
          },
          {
            "key": "lintels",
            "label": "Lintel casting",
            "total": 105767.64,
            "priced": true
          },
          {
            "key": "btr-roofing",
            "label": "Roofing",
            "total": 1730429.5,
            "priced": true
          },
          {
            "key": "btr-overhead",
            "label": "Preliminaries, supervision and contingency",
            "total": 2354735.67,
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
            "detail": "Columns, beams, reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
          }
        ]
      },
      {
        "key": "standard",
        "label": "Standard",
        "pricedTotal": 22341993.25,
        "stages": [
          {
            "key": "btr-site_preparation",
            "label": "Site & Foundation",
            "total": 4707697.97,
            "priced": true
          },
          {
            "key": "btr-ground_floor",
            "label": "Ground Floor",
            "total": 1265084.47,
            "priced": true
          },
          {
            "key": "btr-walls",
            "label": "Wall Construction",
            "total": 3330910,
            "priced": true
          },
          {
            "key": "lintels",
            "label": "Lintel casting",
            "total": 105767.64,
            "priced": true
          },
          {
            "key": "btr-roofing",
            "label": "Roofing",
            "total": 1730429.5,
            "priced": true
          },
          {
            "key": "btr-overhead",
            "label": "Preliminaries, supervision and contingency",
            "total": 2354735.67,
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
            "detail": "Columns, beams, reinforcement and formwork require a project-specific engineer's schedule; no quantities or prices are assumed here"
          }
        ]
      },
      {
        "key": "luxury",
        "label": "Luxury",
        "pricedTotal": 25948473.25,
        "stages": [
          {
            "key": "btr-site_preparation",
            "label": "Site & Foundation",
            "total": 4707697.97,
            "priced": true
          },
          {
            "key": "btr-ground_floor",
            "label": "Ground Floor",
            "total": 1265084.47,
            "priced": true
          },
          {
            "key": "btr-walls",
            "label": "Wall Construction",
            "total": 3330910,
            "priced": true
          },
          {
            "key": "lintels",
            "label": "Lintel casting",
            "total": 105767.64,
            "priced": true
          },
          {
            "key": "btr-roofing",
            "label": "Roofing",
            "total": 1730429.5,
            "priced": true
          },
          {
            "key": "btr-overhead",
            "label": "Preliminaries, supervision and contingency",
            "total": 2354735.67,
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
      "total": 4772395,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 4221716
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
      "total": 5007695,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 4221716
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
      "total": 5739695,
      "packages": [
        {
          "key": "structure",
          "label": "Blockwork and floor slab",
          "total": 4221716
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

export const HOME_SAMPLES_HTML = "<h2>What a 2 bedroom bungalow costs: worked examples</h2>\n<p>2 Bedroom Bungalow (10 rooms, 292.59 m² walls, 83.73 m² floor), costed stage by stage by the same engines.</p>\n<h3>Sample 1: full building, ground floor to roof</h3>\n<p>Every stage of the same bungalow, priced: site and foundation, ground floor, walls, lintels, roof, preliminaries and contingency, plastering, ceiling, floor tiling, plumbing, electrical, paint, doors and windows. Structure to roof ₦13,388,858, plastering ₦923,040, and the services from the Buildocrat Nigeria rate book dated 25 November 2026, whose installed rates already include material, waste and the tradesman's labour.</p>\n<table><caption>Full building cost, NGN, three finish tiers</caption><thead><tr><th scope=\"col\">Finish</th><th scope=\"col\">Total</th><th scope=\"col\">Per m²</th></tr></thead><tbody><tr><th scope=\"row\">Economy</th><td>₦21,171,333</td><td>₦252,852</td></tr><tr><th scope=\"row\">Standard</th><td>₦22,341,993</td><td>₦266,834</td></tr><tr><th scope=\"row\">Luxury</th><td>₦25,948,473</td><td>₦309,907</td></tr></tbody></table>\n<table><caption>Bill of quantities by stage, NGN, three finish tiers</caption><thead><tr><th scope=\"col\">Stage</th><th scope=\"col\">Economy</th><th scope=\"col\">Standard</th><th scope=\"col\">Luxury</th></tr></thead><tbody><tr><th scope=\"row\">Site &amp; Foundation</th><td>₦4,707,698</td><td>₦4,707,698</td><td>₦4,707,698</td></tr><tr><th scope=\"row\">Ground Floor</th><td>₦1,265,084</td><td>₦1,265,084</td><td>₦1,265,084</td></tr><tr><th scope=\"row\">Wall Construction</th><td>₦3,330,910</td><td>₦3,330,910</td><td>₦3,330,910</td></tr><tr><th scope=\"row\">Lintel casting</th><td>₦105,768</td><td>₦105,768</td><td>₦105,768</td></tr><tr><th scope=\"row\">Roofing</th><td>₦1,730,430</td><td>₦1,730,430</td><td>₦1,730,430</td></tr><tr><th scope=\"row\">Preliminaries, supervision and contingency</th><td>₦2,354,736</td><td>₦2,354,736</td><td>₦2,354,736</td></tr><tr><th scope=\"row\">Plastering</th><td>₦923,040</td><td>₦923,040</td><td>₦923,040</td></tr><tr><th scope=\"row\">Ceiling</th><td>₦363,579</td><td>₦551,379</td><td>₦1,133,379</td></tr><tr><th scope=\"row\">Floor tiling</th><td>₦1,211,504</td><td>₦1,559,264</td><td>₦2,602,544</td></tr><tr><th scope=\"row\">Plumbing installation</th><td>₦1,094,456</td><td>₦1,094,456</td><td>₦1,094,456</td></tr><tr><th scope=\"row\">Electrical installation</th><td>₦1,369,829</td><td>₦1,369,829</td><td>₦1,369,829</td></tr><tr><th scope=\"row\">Wall paint</th><td>₦187,100</td><td>₦234,600</td><td>₦384,600</td></tr><tr><th scope=\"row\">Doors, windows and carpentry</th><td>₦2,527,200</td><td>₦3,114,800</td><td>₦4,946,000</td></tr></tbody></table>\n<p>Every stage is priced. The one package still out is the engineer-designed structural frame and reinforcement, which needs a project schedule rather than a market rate.</p>\n<h3>Sample 2: masonry and blockwork for the same bungalow</h3>\n<p>9-inch Hollow Sandcrete Block (450x225x225mm): 2,842 blocks at 9.25 per m² of wall (10 mm joint, 5% waste), 34 bags of cement and 5.75 m³ of sand, ₦2,819,350.</p>\n<h3>Sample 3: POP ceiling over 83.73 m²</h3>\n<p>10 bags of POP cement with channels, cornice and labour, ₦551,379 for the standard ceiling.</p>\n<h3>Sample 4: paint for the same walls</h3>\n<p>Paint takeoff: 292.59 m², two coats, assumed coverage 10 m²/L: 58.5 L, or 3 × 20 L pails.</p>\n<p><small>Quantities are engine estimates, not a quotation. FRELUX Matt (20 L, ₦50,000) and Satin (20 L, ₦100,000) prices were supplied by the owner and are not independently verified; paint coverage is an assumption. Missing rates or engineering quantities are not estimated. Confirm sizes and rates with your supplier before ordering.</small></p>";

export const HOME_PRICE_STRIP_HTML = "<h2>Current building material prices in Nigeria</h2>\n<p>Verified retail prices, each with the date it was checked (production catalog 2026-10-13).</p>\n<table><caption>Headline material prices, Nigeria</caption>\n<thead><tr><th scope=\"col\">Material</th><th scope=\"col\">Price</th><th scope=\"col\">Basis</th><th scope=\"col\">Verified</th></tr></thead>\n<tbody><tr><th scope=\"row\">Cement</th><td>₦12,500</td><td>per bag</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Block</th><td>₦800</td><td>per unit</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Reinforcement bar, 12 mm</th><td>₦10,500</td><td>per length</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Roofing sheet</th><td>₦9,800</td><td>per sheet</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Sharp sand</th><td>₦21,000</td><td>per m³</td><td>2026-10-10</td></tr><tr><th scope=\"row\">Granite</th><td>₦30,000</td><td>per m³</td><td>2026-10-10</td></tr><tr><th scope=\"row\">POP cement</th><td>₦8,500</td><td>per 25 kg bag</td><td>2026-12-05</td></tr><tr><th scope=\"row\">Polystyrene ceiling board</th><td>₦11,500</td><td>per 1.2 x 2.4 m board</td><td>2026-12-05</td></tr></tbody></table>\n<p><a href=\"/material-price-index\">Full price list by city</a>.</p>";

export const HOME_COST_TABLE_HTML = "<h2>How much does building cost in Nigeria?</h2>\n<table><caption>Building cost by house type, Nigeria</caption>\n<thead><tr><th scope=\"col\">Building type</th><th scope=\"col\">Economy</th><th scope=\"col\">Standard</th><th scope=\"col\">Luxury</th></tr></thead>\n<tbody><tr><th scope=\"row\">2 Bedroom Bungalow</th><td>₦21,171,333</td><td>₦22,341,993</td><td>₦25,948,473</td></tr><tr><th scope=\"row\">2 Bedroom Flat</th><td>₦16,737,391</td><td>₦17,740,611</td><td>₦20,583,171</td></tr><tr><th scope=\"row\">3 Bedroom Bungalow</th><td>₦25,589,564</td><td>₦26,989,594</td><td>₦31,551,834</td></tr><tr><th scope=\"row\">4 Bedroom Bungalow</th><td>₦29,857,277</td><td>₦31,419,967</td><td>₦36,792,287</td></tr><tr><th scope=\"row\">4 Bedroom Duplex</th><td>₦31,632,690</td><td>₦33,289,290</td><td>₦38,901,690</td></tr></tbody></table>\n<p>Each figure is the full project cost: materials, labour, preliminaries, supervision and 5% contingency, before land, approvals, external works and the engineer-designed structural frame. The tiers differ by the products they buy: floor tiles, doors, windows, ceiling and paint.</p>";
