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
      "priceDate": "2026-12-02",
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
        "pricedTotal": 13412521.99,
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
            "key": "btr-structural_frame",
            "label": "Structural Frame",
            "total": 0,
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
            "total": 315647,
            "priced": true
          },
          {
            "key": "walls",
            "label": "Wall paint",
            "total": 13500,
            "priced": true
          },
          {
            "key": "openings",
            "label": "Doors and windows",
            "total": null,
            "priced": false
          }
        ],
        "unpriced": [
          {
            "label": "Doors and windows",
            "detail": "7 doors and 9 windows counted, rate required"
          }
        ]
      },
      {
        "key": "standard",
        "label": "Standard",
        "pricedTotal": 13651371.99,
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
            "key": "btr-structural_frame",
            "label": "Structural Frame",
            "total": 0,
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
            "total": 492997,
            "priced": true
          },
          {
            "key": "walls",
            "label": "Wall paint",
            "total": 75000,
            "priced": true
          },
          {
            "key": "openings",
            "label": "Doors and windows",
            "total": null,
            "priced": false
          }
        ],
        "unpriced": [
          {
            "label": "Doors and windows",
            "detail": "7 doors and 9 windows counted, rate required"
          }
        ]
      },
      {
        "key": "luxury",
        "label": "Luxury",
        "pricedTotal": 14184871.99,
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
            "key": "btr-structural_frame",
            "label": "Structural Frame",
            "total": 0,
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
            "total": 1011497,
            "priced": true
          },
          {
            "key": "walls",
            "label": "Wall paint",
            "total": 90000,
            "priced": true
          },
          {
            "key": "openings",
            "label": "Doors and windows",
            "total": null,
            "priced": false
          }
        ],
        "unpriced": [
          {
            "label": "Doors and windows",
            "detail": "7 doors and 9 windows counted, rate required"
          }
        ]
      }
    ]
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

export const HOME_SAMPLES_HTML = "<h2>What a 2 bedroom bungalow costs: worked examples</h2>\n<p>These are worked examples, not illustrations. The building is FRELUX's 2 Bedroom Bungalow preset (8 rooms, 255.57 m² of wall, 76.89 m² of floor). Quantities come from the engines the calculator pages run; money comes from the bundled price book for NG (production catalog 2026-10-13), with the verification date on every rate.</p>\n<h3>Sample 1: build to roof, full building cost in three tiers</h3>\n<p>The whole building: foundation, ground floor, walls, frame and roof from the Build-to-Roof engine (₦12,282,175 with labour and contingency), then plastering (₦801,200 over 511.14 m²), ceiling and paint. 7 doors and 9 windows are counted but unpriced: this market has no verified rate.</p>\n<table><caption>Bill of quantities by stage, NGN, three finish tiers</caption><thead><tr><th scope=\"col\">Stage</th><th scope=\"col\">Economy</th><th scope=\"col\">Standard</th><th scope=\"col\">Luxury</th></tr></thead><tbody><tr><th scope=\"row\">Site &amp; Foundation</th><td>₦4,125,641</td><td>₦4,125,641</td><td>₦4,125,641</td></tr><tr><th scope=\"row\">Ground Floor</th><td>₦1,158,828</td><td>₦1,158,828</td><td>₦1,158,828</td></tr><tr><th scope=\"row\">Wall Construction</th><td>₦3,103,098</td><td>₦3,103,098</td><td>₦3,103,098</td></tr><tr><th scope=\"row\">Structural Frame</th><td>₦0</td><td>₦0</td><td>₦0</td></tr><tr><th scope=\"row\">Roofing</th><td>₦1,604,743</td><td>₦1,604,743</td><td>₦1,604,743</td></tr><tr><th scope=\"row\">Preliminaries, supervision and contingency</th><td>₦2,289,865</td><td>₦2,289,865</td><td>₦2,289,865</td></tr><tr><th scope=\"row\">Plastering</th><td>₦801,200</td><td>₦801,200</td><td>₦801,200</td></tr><tr><th scope=\"row\">Ceiling</th><td>₦315,647</td><td>₦492,997</td><td>₦1,011,497</td></tr><tr><th scope=\"row\">Wall paint</th><td>₦13,500</td><td>₦75,000</td><td>₦90,000</td></tr><tr><th scope=\"row\">Doors and windows</th><td>rate required</td><td>rate required</td><td>rate required</td></tr></tbody></table>\n<p>Priced totals: Economy ₦13,412,522, Standard ₦13,651,372, Luxury ₦14,184,872.</p>\n<h3>Sample 2: masonry and blockwork for the same bungalow</h3>\n<p>9-inch Hollow Sandcrete Block (450x225x225mm): 2,483 blocks at 9.25 per m² of wall (10 mm joint, 5% waste), 29 bags of cement and 5.02 m³ of sand, ₦2,454,320.</p>\n<h3>Sample 3: POP ceiling over 76.89 m²</h3>\n<p>34 gypsum boards with channels, screws, cornice and labour, ₦492,997 for the standard ceiling.</p>\n<h3>Sample 4: paint for the same walls</h3>\n<p>255.57 m² of wall at two coats and 10 m² per litre is 51.1 litres, or 3 pails of 20 litres. The paint calculator on this page runs the same engine.</p>\n<p><small>Quantities are engine estimates, not a fixed-price quotation. Where a market has no verified price for a material, FRELUX shows the line as unpriced rather than estimating it. Confirm sizes and rates with your supplier before ordering.</small></p>";
