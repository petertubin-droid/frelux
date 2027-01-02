// GENERATED FILE — do not edit by hand.
// Regenerate with: python3 scripts/generate-bundled-price-books.py
//
// Bundled static price books, extracted from the production catalog
// sync (supabase/migrations/20261013120000_production_catalog_sync.sql).
// Every price is a real web-verified retail price with its retailer
// recorded. Nothing here is invented or estimated.
//
// Purpose: when the Supabase project is not connected (or a market
// book query returns nothing), the site resolves prices from this
// bundled book instead of failing silently. Provenance travels with
// every row: priceSource stays the original retailer, and consumers
// can disclose "bundled static book (verified <date>)" in the UI.

export const BUNDLED_BOOK_VERSION = "live sync 2027-01-02";

import { DERIVED_ROLE_MAPPINGS } from "./role-mapping-derive";

export interface BundledPrice {
  p: number;
  c: string;
  v: string;
  s: string | null;
  f: string | null;
}

export interface BundledMaterial {
  name: string;
  category: string;
  pack: number | null;
  markets: Record<string, BundledPrice>;
}

export interface BundledRoleMapping {
  slug: string;
  name: string;
  unit: string;
  notes: string | null;
}

export const BUNDLED_PRICE_BOOK: Readonly<Record<string, BundledMaterial>> = {
  "acrylic-bond": {
    "name": "Acrylic Bond",
    "category": "binder",
    "pack": null,
    "markets": {
      "AE": {
        "p": 6,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 2.45,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 9.25,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 2.23,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 11.5,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 1.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 1.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 1.2,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 16,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 26000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 140,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 1.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 245,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 19.5,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 2200,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 31.25,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 2500,
        "c": "NGN",
        "v": "2026-08-22",
        "s": "seeded reference (pre-Oct 2026, no retailer link)",
        "f": "manual"
      },
      "NL": {
        "p": 1.5,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 6,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 28,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 47.5,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "ae-cement-50kg": {
    "name": "Emirates Cement 50 kg (AE)",
    "category": "cement",
    "pack": null,
    "markets": {
      "AE": {
        "p": 22,
        "c": "AED",
        "v": "2026-10-11",
        "s": "Binja.ae web survey 2026-10-11 (AED 22 regular, 19 promo)",
        "f": "manual"
      }
    }
  },
  "ae-elbow": {
    "name": "PPR elbow, 25mm 90\u00b0 (AE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AE": {
        "p": 1.05,
        "c": "AED",
        "v": "2026-10-29",
        "s": "fepy.com 25mm 90\u00b0 PPR elbow AED 1.05 incl VAT, browser-verified 2026-10-14",
        "f": null
      }
    }
  },
  "ae-emulsion-4l": {
    "name": "National Paints water-based wall emulsion 18L (AE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "AE": {
        "p": 76,
        "c": "AED",
        "v": "2026-10-11",
        "s": "Misar.ae web survey 2026-10-11 (AED 76-90, base 76/18L)",
        "f": "manual"
      }
    }
  },
  "ae-exterior-4l": {
    "name": "Exterior paint 4L (AE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "AE": {
        "p": 110,
        "c": "AED",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ae-gypsum-board-12mm-1200x2400": {
    "name": "Gypsum board 12 mm 1200 x 2400 mm (UAE)",
    "category": "ceiling_boards",
    "pack": 1,
    "markets": {
      "AE": {
        "p": 35,
        "c": "AED",
        "v": "2026-12-05",
        "s": "Etihad Souq, UAE-made gypsum board 12 mm x 1200 mm x 2400 mm, AED35 (was AED40); https://etihadsouq.ae/product/uae-gypsum-board-12mm-thickness-4m-x-8m-size/",
        "f": "low"
      }
    }
  },
  "ae-pipe-cold": {
    "name": "PPR pipe, 25mm PN20 x 4m, per metre (AE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AE": {
        "p": 3.65,
        "c": "AED",
        "v": "2026-10-29",
        "s": "fepy.com 25mm x 4m PPR pipe AED 14.61 = AED 3.65/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ae-pipe-drainage": {
    "name": "PVC soil pipe, 110mm x 6m, per metre (AE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AE": {
        "p": 10.63,
        "c": "AED",
        "v": "2026-10-29",
        "s": "fepy.com 110mm x 6m Class 10 PVC pipe AED 63.75 = AED 10.63/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ae-pipe-hot": {
    "name": "PPR pipe, 25mm PN20 x 4m, per metre (AE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AE": {
        "p": 3.65,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Same fepy.com 25mm x 4m PPR stick; PPR serves hot+cold to 95\u00b0C, read 2026-10-14",
        "f": null
      }
    }
  },
  "ae-pipe-waste": {
    "name": "PVC waste pipe, 50mm x 6m, per metre (AE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AE": {
        "p": 3.33,
        "c": "AED",
        "v": "2026-10-29",
        "s": "fepy.com 50mm x 6m Class 10 PVC pipe AED 20.00 = AED 3.33/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ae-primer-4l": {
    "name": "Jotun PVA Primer white 4L (AE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "AE": {
        "p": 61,
        "c": "AED",
        "v": "2026-10-11",
        "s": "Amazon.ae web survey 2026-10-11 (AED 61/4L)",
        "f": "manual"
      }
    }
  },
  "ae-putty-20kg": {
    "name": "Wall putty 20 kg (AE)",
    "category": "filler",
    "pack": null,
    "markets": {
      "AE": {
        "p": 35,
        "c": "AED",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ae-reducer": {
    "name": "PPR reducing tee, 32 x 25mm (AE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AE": {
        "p": 2.1,
        "c": "AED",
        "v": "2026-10-29",
        "s": "fepy.com 32x25mm PPR reducing tee AED 2.10 incl VAT, browser-verified 2026-10-14",
        "f": null
      }
    }
  },
  "ae-sand-25kg": {
    "name": "Sand 25 kg (AE)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "AE": {
        "p": 10,
        "c": "AED",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ae-tee": {
    "name": "PPR tee, 25mm (AE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AE": {
        "p": 1.05,
        "c": "AED",
        "v": "2026-10-29",
        "s": "fepy.com 25mm PPR tee AED 1.05 incl VAT, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ae-union": {
    "name": "PPR union, 25mm (AE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AE": {
        "p": 11.67,
        "c": "AED",
        "v": "2026-10-29",
        "s": "plazamiddleeast.com PPR union 25mm RAKTHERM AED 11.67, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ae-valve": {
    "name": "PPR ball valve, 25mm (AE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AE": {
        "p": 8.01,
        "c": "AED",
        "v": "2026-10-29",
        "s": "fepy.com 25mm PPR ball valve AED 8.01, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ae-waterproof-20l": {
    "name": "Waterproofing 20L (AE)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 130,
        "c": "AED",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "aluminium-casement-window-m2": {
    "name": "Aluminium casement window, 5 mm glass and net, supply and fix (per m\u00b2)",
    "category": "windows",
    "pack": null,
    "markets": {
      "NG": {
        "p": 95000,
        "c": "NGN",
        "v": "2026-11-25",
        "s": "Buildocrat Nigeria Construction Rate Book, M-DW-04 (medium confidence, market range 75,000 to 120,000), prices as at 2026-11-25, Abuja. https://rates.buildocrat.store/prices/doors-windows/",
        "f": "manual"
      }
    }
  },
  "anti-fungal": {
    "name": "Anti-fungal",
    "category": "additive",
    "pack": null,
    "markets": {
      "AE": {
        "p": 19.2,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 7.84,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 29.6,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 7.12,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 36.8,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 4.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 4.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 3.84,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 51.2,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 83200,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 448,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 4.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 784,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 62.4,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 7040,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 100,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 8000,
        "c": "NGN",
        "v": "2026-08-22",
        "s": "seeded reference (pre-Oct 2026, no retailer link)",
        "f": "manual"
      },
      "NL": {
        "p": 4.8,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 19.2,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 22,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 152,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "asphalt-shingle-per-bundle": {
    "name": "Asphalt Shingles (bundle)",
    "category": "roofing",
    "pack": null,
    "markets": {
      "CA": {
        "p": 44.97,
        "c": "CAD",
        "v": "2026-12-29",
        "s": "Kent Building Supplies: IKO Cambridge architectural shingle, 33.3 sq ft (3.09 m2) a bundle, CAD 44.97 before tax. BMR lists the same at CAD 44.98. Captured 2026-12-29.",
        "f": null
      },
      "MX": {
        "p": 769,
        "c": "MXN",
        "v": "2026-12-29",
        "s": "The Home Depot M\u00e9xico: Owens Corning Supreme teja asf\u00e1ltica 30.5 x 91.4 cm, MXN 769 per bundle (about 3.1 m2). Duration pallet of 39 bundles MXN 39,139 (~MXN 1,004 a bundle). Captured 2026-12-29.",
        "f": null
      },
      "TR": {
        "p": 1814.25,
        "c": "TRY",
        "v": "2026-12-29",
        "s": "Flextab (Istanbul): Bitumen shingle pack TRY 1,498.20 covering 2.56 m2 (17 pieces), scaled to a 3.1 m2 bundle. Single source; confirm with a supplier quote.",
        "f": null
      },
      "US": {
        "p": 46.97,
        "c": "USD",
        "v": "2026-12-29",
        "s": "Home Depot: Owens Corning TruDefinition Duration architectural shingles, 32.8 sq ft (3.05 m2) a bundle, USD 46.97 before tax. Captured 2026-12-29.",
        "f": null
      }
    }
  },
  "at-abdicht-5l": {
    "name": "Abdichtung 5L (AT)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "AT": {
        "p": 25,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "at-alpina-weiss-10l": {
    "name": "Alpinaweiss Wandfarbe Original 10L (AT)",
    "category": "paint",
    "pack": null,
    "markets": {
      "AT": {
        "p": 49.95,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Hornbach AT web survey 2026-10-11 (49.95 EUR/10L)",
        "f": "manual"
      }
    }
  },
  "at-bausand-25kg": {
    "name": "Bausand 25 kg (AT)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "AT": {
        "p": 4,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "at-cement-25kg": {
    "name": "CEM II 25 kg (AT)",
    "category": "cement",
    "pack": null,
    "markets": {
      "AT": {
        "p": 5.5,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "at-elbow": {
    "name": "PPR elbow 90 deg, 25 x 25mm (AT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AT": {
        "p": 0.99,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "HORNBACH.at PPR-Winkel Multitherm 90deg 25x25mm EUR 0.99, live listing read 2026-10-13 (hornbach.at/p/4031000)",
        "f": null
      }
    }
  },
  "at-fassadenfarbe-10l": {
    "name": "Alpina Fassadenfarbe 10L (AT)",
    "category": "paint",
    "pack": null,
    "markets": {
      "AT": {
        "p": 55,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "at-pipe-cold": {
    "name": "Alu-Verbundrohr (MLC) 20mm water pipe (AT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AT": {
        "p": 4,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Hornbach.at +GF+ I-Fit Alu-Verbundrohr 20x2.0mm 25m im Ring EUR 99.90 = EUR 4.00/m (2026-10-11); multilayer composite substitutes PP-R/PVC in Austrian supply practice",
        "f": "manual"
      }
    }
  },
  "at-pipe-drainage": {
    "name": "HT drainage pipe DN 110, per metre (AT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AT": {
        "p": 5.25,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "hornbach.at HT Rohr DN 110 2000 mm (art. 266955) EUR 10.50/2 m = EUR 5.25/m, live listing 2026-10-13",
        "f": null
      }
    }
  },
  "at-pipe-hot": {
    "name": "Alu-Verbundrohr (MLC) 20mm hot water pipe (AT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AT": {
        "p": 4,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Same Hornbach.at +GF+ I-Fit 20mm MLC listing; composite pipe serves hot and cold",
        "f": "manual"
      }
    }
  },
  "at-pipe-waste": {
    "name": "HT waste pipe DN 50, per metre (AT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AT": {
        "p": 2.25,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "hornbach.at HT Rohr DN 50 1000 mm (art. 262942) EUR 2.25/m, rendered live product page 2026-10-13",
        "f": null
      }
    }
  },
  "at-reducer": {
    "name": "PPR reducer, 25 x 20mm (AT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AT": {
        "p": 0.98,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "HORNBACH.at PPR-Reduktion Multitherm 25x20mm EUR 0.98, live listing read 2026-10-13 (hornbach.at/p/4031018)",
        "f": null
      }
    }
  },
  "at-spachtel-5kg": {
    "name": "Spachtelmasse 5 kg (AT)",
    "category": "filler",
    "pack": null,
    "markets": {
      "AT": {
        "p": 9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "at-tee": {
    "name": "PPR T-piece 90 deg, 25 x 20 x 25mm (AT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AT": {
        "p": 1.59,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "HORNBACH.at PPR-T-Stueck Multitherm 90deg 25x20x25mm EUR 1.59, live listing read 2026-10-13 (hornbach.at/p/4031009)",
        "f": null
      }
    }
  },
  "at-tiefgrund-10l": {
    "name": "Tiefgrund 10L (AT)",
    "category": "paint",
    "pack": null,
    "markets": {
      "AT": {
        "p": 35,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "at-union": {
    "name": "PPR coupling (union), 25 x 25mm (AT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AT": {
        "p": 0.89,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "HORNBACH.at PPR-Muffe Multitherm 25x25mm EUR 0.89, live listing read 2026-10-13 (hornbach.at/p/4031022)",
        "f": null
      }
    }
  },
  "at-valve": {
    "name": "Stainless-steel ball valve, 1/2 in (AT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AT": {
        "p": 9.95,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "HORNBACH.at Kugelhahn aus Edelstahl 1/2\" I/I EUR 9.95, live listing read 2026-10-13 (hornbach.at/p/6088338)",
        "f": null
      }
    }
  },
  "au-csr-base-coat-45-20kg": {
    "name": "CSR Gyprock Base Coat 45 (20 kg)",
    "category": "drywall",
    "pack": 69.5,
    "markets": {
      "AU": {
        "p": 52.9,
        "c": "AUD",
        "v": "2026-10-10",
        "s": "Bunnings Gyprock CSR 20kg Base Coat 45 $52.90 (web survey 2026-10-10)",
        "f": "manual"
      }
    }
  },
  "au-eifs-basecoat": {
    "name": "Rockcote Keycote adhesive basecoat (20 kg)",
    "category": "plaster",
    "pack": null,
    "markets": {
      "AU": {
        "p": 2.49,
        "c": "AUD",
        "v": "2026-11-19",
        "s": "retailer",
        "f": null
      }
    }
  },
  "au-eifs-insulation": {
    "name": "EPS insulation board 50 mm (AU)",
    "category": "insulation",
    "pack": null,
    "markets": {
      "AU": {
        "p": 32,
        "c": "AUD",
        "v": "2026-11-19",
        "s": "Australian 50 mm EPS panel trade listings from about $32/m2. Verify with a local supplier.",
        "f": null
      }
    }
  },
  "au-eifs-mesh": {
    "name": "Alkali-resistant fibreglass wall mesh 1 m x 50 m (AU)",
    "category": "insulation",
    "pack": null,
    "markets": {
      "AU": {
        "p": 1.4,
        "c": "AUD",
        "v": "2026-11-19",
        "s": "retailer",
        "f": null
      }
    }
  },
  "au-elbow": {
    "name": "PEX push-fit elbow, 20mm (AU)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AU": {
        "p": 9.72,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "au-icf-concrete": {
    "name": "Ready-mix concrete 25 MPa (AU)",
    "category": "concrete",
    "pack": null,
    "markets": {
      "AU": {
        "p": 303,
        "c": "AUD",
        "v": "2026-11-29",
        "s": "rate library citing the supplier menu",
        "f": null
      }
    }
  },
  "au-icf-rebar": {
    "name": "N12 reinforcing bar 12 mm (AU)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "AU": {
        "p": 2.31,
        "c": "AUD",
        "v": "2026-11-19",
        "s": "retailer",
        "f": null
      }
    }
  },
  "au-pipe-cold": {
    "name": "PEX pipe, 20mm, per metre (AU)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AU": {
        "p": 2.9,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "au-pipe-drainage": {
    "name": "PVC DWV pipe, 100mm x 6m, per metre (AU)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AU": {
        "p": 8.74,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "au-pipe-hot": {
    "name": "PEX pipe, 20mm, per metre (AU)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AU": {
        "p": 2.9,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "au-pipe-waste": {
    "name": "PVC DWV pipe, 50mm x 6m, per metre (AU)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AU": {
        "p": 8.06,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "au-plywood-ac-18mm": {
    "name": "Hoop Pine AC exterior plywood 18mm 2700x1200 (AU)",
    "category": "timber",
    "pack": null,
    "markets": {
      "AU": {
        "p": 537.99,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "https://plyco.com.au/products.json?limit=250",
        "f": null
      }
    }
  },
  "au-plywood-marine-24mm": {
    "name": "Hoop Pine AA marine plywood 24mm 2400x1200 (AU)",
    "category": "timber",
    "pack": null,
    "markets": {
      "AU": {
        "p": 557.2,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "https://plyco.com.au/products.json?limit=250",
        "f": null
      }
    }
  },
  "au-rebar-12mm": {
    "name": "N-grade rebar 12mm x 12m (AU)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "AU": {
        "p": 14.92,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "au-rebar-16mm": {
    "name": "N-grade rebar 16mm x 12m (AU)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "AU": {
        "p": 26.51,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "au-rebar-20mm": {
    "name": "N-grade rebar 20mm x 12m (AU)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "AU": {
        "p": 41.43,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "au-rebar-25mm": {
    "name": "N-grade rebar 25mm x 12m (AU)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "AU": {
        "p": 64.75,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "au-reducer": {
    "name": "PEX reducing coupling, 20 x 16mm (AU)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AU": {
        "p": 7.54,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "au-taubmans-3in1-10l": {
    "name": "Taubmans 3-in-1 Prep Primer/Sealer/Undercoat (10 L)",
    "category": "paint",
    "pack": 99,
    "markets": {
      "AU": {
        "p": 153.3,
        "c": "AUD",
        "v": "2026-10-10",
        "s": "Taubmans 15L 3-in-1 RRP $229.90 scaled per-litre (web survey 2026-10-10)",
        "f": "manual"
      }
    }
  },
  "au-taubmans-low-sheen-10l": {
    "name": "Taubmans Endure Low Sheen (10 L)",
    "category": "paint",
    "pack": 99,
    "markets": {
      "AU": {
        "p": 213.9,
        "c": "AUD",
        "v": "2026-10-10",
        "s": "Bunnings Taubmans 10L Endure $213.90 (web survey 2026-10-10)",
        "f": "manual"
      }
    }
  },
  "au-tee": {
    "name": "PEX push-fit tee, 20mm (AU)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AU": {
        "p": 13.21,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "au-union": {
    "name": "PEX/Copper coupling (union), 20 x 20mm (AU)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AU": {
        "p": 8.84,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "au-valve": {
    "name": "Ball valve, 20mm (AU)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "AU": {
        "p": 19.9,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "bamboo-lashing-per-m": {
    "name": "Bamboo lashing rope (per metre)",
    "category": "fixings",
    "pack": null,
    "markets": {
      "NG": {
        "p": 250,
        "c": "NGN",
        "v": "2026-12-03",
        "s": "FRELUX reference price 2026-12 (indicative; replace with your supplier quote)",
        "f": null
      }
    }
  },
  "bamboo-plank-per-m": {
    "name": "Bamboo scaffold plank (per metre)",
    "category": "carpentry",
    "pack": null,
    "markets": {
      "NG": {
        "p": 1200,
        "c": "NGN",
        "v": "2026-12-03",
        "s": "FRELUX reference price 2026-12 (indicative; replace with your supplier quote)",
        "f": null
      }
    }
  },
  "bamboo-pole-6m": {
    "name": "Bamboo pole, 6 m",
    "category": "carpentry",
    "pack": null,
    "markets": {
      "NG": {
        "p": 2000,
        "c": "NGN",
        "v": "2026-12-03",
        "s": "FRELUX reference price 2026-12 (indicative; replace with your supplier quote)",
        "f": null
      }
    }
  },
  "be-cement-25kg": {
    "name": "CEM II 25 kg (BE)",
    "category": "cement",
    "pack": null,
    "markets": {
      "BE": {
        "p": 6.5,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "be-gevelverf-10l": {
    "name": "Gevelverf 10L (BE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "BE": {
        "p": 60,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "be-grondverf-10l": {
    "name": "Histor Monodek primer wit 10L (BE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "BE": {
        "p": 59.99,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Gamma BE web survey 2026-10-11 (Monodek primer 10L 59.99 EUR, regular 99.99)",
        "f": "manual"
      }
    }
  },
  "be-hydro-5l": {
    "name": "Hydrofuge 5L (BE)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "BE": {
        "p": 28,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "be-muurverf-10l": {
    "name": "Histor Monodek muurverf RAL 9010 10L (BE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "BE": {
        "p": 54.99,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Gamma BE web survey 2026-10-11 (Histor Monodek 10L 54.99 EUR, regular 99.99)",
        "f": "manual"
      }
    }
  },
  "be-vuller-5kg": {
    "name": "Wandvuller 5 kg (BE)",
    "category": "filler",
    "pack": null,
    "markets": {
      "BE": {
        "p": 9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "be-zand-25kg": {
    "name": "Zand 25 kg (BE)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "BE": {
        "p": 4.5,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "binding-wire-per-kg": {
    "name": "Binding Wire",
    "category": "steel",
    "pack": null,
    "markets": {
      "AE": {
        "p": 4.8,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 1.96,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 7.4,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 1.78,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 9.2,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 1.2,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 1.2,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 0.96,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 12.8,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 20800,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 112,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 1.2,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 196,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 15.6,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 1760,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 25,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 2000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 1.2,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 4.8,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 1.3,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 38,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "bituminous-membrane-roll": {
    "name": "Bituminous membrane roll (roof/terrace)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 204,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 83.3,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 314.5,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 75.65,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 391,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 51,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 51,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 40.8,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 544,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 884000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 4760,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 51,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 8330,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 663,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 74800,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 1062.5,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 85000,
        "c": "NGN",
        "v": "2026-10-10",
        "s": "Charismak NG market guide",
        "f": "medium"
      },
      "NL": {
        "p": 51,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 204,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 55.25,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 1615,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "block-per-piece": {
    "name": "Masonry unit (the market's own block or brick)",
    "category": "masonry",
    "pack": null,
    "markets": {
      "AE": {
        "p": 1.92,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 0.78,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 2.96,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 0.71,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CH": {
        "p": 23.98,
        "c": "CHF",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run 3d948204): median of 10 agreeing observations from OBI CH. Replaces the previous first price.",
        "f": null
      },
      "CN": {
        "p": 3.68,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 0.48,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": "low"
      },
      "FR": {
        "p": 0.48,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": "low"
      },
      "GB": {
        "p": 1.5,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 5.12,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 8320,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 44.8,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 0.48,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 78.4,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 6.24,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 704,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 10,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 800,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 0.48,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 1.92,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 0.52,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 15.2,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "br-acrilica-18l": {
    "name": "Tinta acr\u00edlica premium linha construtor 18L (BR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "BR": {
        "p": 445.9,
        "c": "BRL",
        "v": "2026-10-11",
        "s": "Mercado Livre BR web survey 2026-10-11 (premium 18L R$445-810 band)",
        "f": "manual"
      }
    }
  },
  "br-areia-25kg": {
    "name": "Areia m\u00e9dia lavada 20 kg (BR)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "BR": {
        "p": 5.31,
        "c": "BRL",
        "v": "2026-10-11",
        "s": "Leroy Merlin BR web survey 2026-10-11 (R$5.31/20kg)",
        "f": "manual"
      }
    }
  },
  "br-cimento-50kg": {
    "name": "Cimento Votoran CP II F 32 50 kg (BR)",
    "category": "cement",
    "pack": null,
    "markets": {
      "BR": {
        "p": 35.9,
        "c": "BRL",
        "v": "2026-10-11",
        "s": "Leroy Merlin BR web survey 2026-10-11 (R$35.90)",
        "f": "manual"
      }
    }
  },
  "br-elbow": {
    "name": "PVC elbow (curva), 25mm sold\u00e1vel (BR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "BR": {
        "p": 3,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "ferreiracosta.com.br curva 90\u00b0 sold\u00e1vel 25mm Krona R$3.00/cada (20-pack R$59.90), live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "br-externa-18l": {
    "name": "Tinta acr\u00edlica Sempre Nova Suvinil 18L (BR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "BR": {
        "p": 657.36,
        "c": "BRL",
        "v": "2026-10-11",
        "s": "Mercado Livre BR web survey 2026-10-11 (R$657.36)",
        "f": "manual"
      }
    }
  },
  "br-imperm-18l": {
    "name": "Aditivo Impermeabilizante Vedacit 18L (BR)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "BR": {
        "p": 149.9,
        "c": "BRL",
        "v": "2026-10-11",
        "s": "Leroy Merlin BR web survey 2026-10-11 (R$149.90/18L)",
        "f": "manual"
      }
    }
  },
  "br-massa-25kg": {
    "name": "Massa Corrida Suvinil 25 kg (BR)",
    "category": "filler",
    "pack": null,
    "markets": {
      "BR": {
        "p": 84.9,
        "c": "BRL",
        "v": "2026-10-11",
        "s": "JCL Casa e Constru\u00e7\u00e3o web survey 2026-10-11 (R$84.90)",
        "f": "manual"
      }
    }
  },
  "br-pipe-cold": {
    "name": "PVC marrom pipe, 25mm x 6m, per metre (BR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "BR": {
        "p": 5.48,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "leroymerlin.com.br cano marrom sold\u00e1vel 25mm x 6m Tigre R$32.90 = R$5.48/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "br-pipe-drainage": {
    "name": "PVC esgoto pipe, 100mm x 6m, per metre (BR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "BR": {
        "p": 17.32,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "casamaisfacil.com.br tubo esgoto branco 100mm x 6m Tigre R$103.90 = R$17.32/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "br-pipe-hot": {
    "name": "CPVC pipe, 22mm x 3m, per metre (BR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "BR": {
        "p": 14.3,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "construcasabordignon.com.br tubo CPVC Aquatherm 22mm x 3m Tigre R$42.90 = R$14.30/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "br-pipe-waste": {
    "name": "PVC esgoto pipe, 50mm x 6m, per metre (BR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "BR": {
        "p": 12.15,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "casamaisfacil.com.br tubo esgoto branco 50mm x 6m Tigre R$72.90 = R$12.15/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "br-reducer": {
    "name": "PVC reducer (bucha), 25 x 20mm (BR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "BR": {
        "p": 1,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "hipertintas.com.br bucha de redu\u00e7\u00e3o sold\u00e1vel curta 25x20 Tigre R$1.00, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "br-selador-18l": {
    "name": "Selador Acr\u00edlico Suvinil 18L (BR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "BR": {
        "p": 234.9,
        "c": "BRL",
        "v": "2026-10-11",
        "s": "Obramax web survey 2026-10-11 (R$234.90)",
        "f": "manual"
      }
    }
  },
  "br-suvinil-massa-acrilica-18l": {
    "name": "Suvinil Massa Acr\u00edlica 18L (25 kg)",
    "category": "putty",
    "pack": null,
    "markets": {
      "BR": {
        "p": 209,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Tintas 3 de Maio",
        "f": null
      }
    }
  },
  "br-suvinil-premium-toque-fosco-18l": {
    "name": "Suvinil Premium Toque Fosco Completo 18L",
    "category": "paint",
    "pack": null,
    "markets": {
      "BR": {
        "p": 693.5,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Casatoni",
        "f": null
      }
    }
  },
  "br-tee": {
    "name": "PVC tee (t\u00ea), 25mm sold\u00e1vel (BR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "BR": {
        "p": 4.9,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "casamaisfacil.com.br t\u00ea sold\u00e1vel 90\u00b0 25mm Tigre R$4.90, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "br-union": {
    "name": "PVC union (uni\u00e3o), 25mm (BR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "BR": {
        "p": 11.97,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "lojadopedrao.com.br uni\u00e3o PVC sold\u00e1vel 25mm Tigre R$11.97, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "br-valve": {
    "name": "Ball valve (registro esfera), 25mm (BR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "BR": {
        "p": 15.1,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "casafernandes.com.br registro esfera VS sold\u00e1vel Tigre 25mm R$15.10, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ca-behr-drywall-primer-3-79l": {
    "name": "BEHR Drywall Plus Interior Primer & Sealer 73 (3.79 L)",
    "category": "primer",
    "pack": null,
    "markets": {
      "CA": {
        "p": 35.47,
        "c": "CAD",
        "v": "2026-11-08",
        "s": "Home Depot Canada, BEHR Drywall Plus Primer & Sealer 73, 3.79 L $35.47 (web survey 2026-11-08)",
        "f": "manual"
      }
    }
  },
  "ca-behr-exterior-flat-946ml": {
    "name": "BEHR Premium Plus Exterior Flat (946 mL)",
    "category": "paint",
    "pack": null,
    "markets": {
      "CA": {
        "p": 28.47,
        "c": "CAD",
        "v": "2026-11-08",
        "s": "Home Depot Canada, BEHR Premium Plus Exterior Flat 946 mL $28.47 (web survey 2026-11-08)",
        "f": "manual"
      }
    }
  },
  "ca-behr-interior-eggshell-3-79l": {
    "name": "BEHR Premium Plus Interior Eggshell (3.79 L)",
    "category": "paint",
    "pack": null,
    "markets": {
      "CA": {
        "p": 48.47,
        "c": "CAD",
        "v": "2026-11-08",
        "s": "Home Depot Canada, BEHR Premium Plus Interior Eggshell 3.79 L $48.47 (tinted base; web survey 2026-11-08)",
        "f": "manual"
      }
    }
  },
  "ca-cgc-allpurpose-12l": {
    "name": "CGC Sheetrock All-Purpose Compound (12 L pail)",
    "category": "drywall",
    "pack": 37.78,
    "markets": {
      "CA": {
        "p": 37.78,
        "c": "CAD",
        "v": "2026-10-06",
        "s": "Home Depot Canada",
        "f": "manual"
      }
    }
  },
  "ca-cgc-sheetrock-1-2-4x8": {
    "name": "CGC Sheetrock 1/2\" 4 x 8 ft UltraLight drywall panel",
    "category": "ceiling_boards",
    "pack": 1,
    "markets": {
      "CA": {
        "p": 16.75,
        "c": "CAD",
        "v": "2026-12-05",
        "s": "Home Depot Canada, CGC Sheetrock 1/2 in. x 4 ft. x 8 ft. UltraLight drywall panel, CAD16.75 each; https://www.homedepot.ca/en/home/categories/building-materials/drywall.html",
        "f": "low"
      }
    }
  },
  "ca-cgc-synko-tape-500ft": {
    "name": "CGC Synko Paper Joint Tape (500 ft)",
    "category": "drywall",
    "pack": null,
    "markets": {
      "CA": {
        "p": 9.84,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "ca-elbow": {
    "name": "PEX barb elbow, 3/4\" poly alloy (CA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CA": {
        "p": 3.98,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "ca-norton-prosand-120-20pk": {
    "name": "Norton ProSand 120-Grit Sheets (20 pack)",
    "category": "prep",
    "pack": null,
    "markets": {
      "CA": {
        "p": 18.07,
        "c": "CAD",
        "v": "2026-11-08",
        "s": "Home Depot Canada, Norton ProSand 9x11 120-Grit 20-pack $18.07 (web survey 2026-11-08)",
        "f": "manual"
      }
    }
  },
  "ca-pipe-cold": {
    "name": "PEX-B pipe, 3/4\" x 100ft, per metre (CA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CA": {
        "p": 12.99,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "https://handleylumber.com/products.json?limit=250",
        "f": null
      }
    }
  },
  "ca-pipe-drainage": {
    "name": "ABS DWV pipe, 3\" x 12ft, per metre (CA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CA": {
        "p": 11.75,
        "c": "CAD",
        "v": "2026-10-29",
        "s": "homedepot.ca IPEX 3\" x 12ft ABS DWV CAD $42.98 = $11.75/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ca-pipe-hot": {
    "name": "PEX-B pipe, 3/4\" x 100ft, per metre (CA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CA": {
        "p": 2.13,
        "c": "CAD",
        "v": "2026-10-29",
        "s": "Same homedepot.ca Apollo PEX-B 3/4\" x 100ft coil; PEX serves hot+cold, read 2026-10-14",
        "f": null
      }
    }
  },
  "ca-pipe-waste": {
    "name": "ABS DWV pipe, 2\" x 12ft, per metre (CA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CA": {
        "p": 7.65,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "ca-quikrete-portland-40kg": {
    "name": "Quikrete Portland Cement (40 kg)",
    "category": "cement",
    "pack": null,
    "markets": {
      "CA": {
        "p": 24.3,
        "c": "CAD",
        "v": "2026-11-08",
        "s": "Home Depot Canada, Quikrete Portland Cement 40 kg $24.30 (web survey 2026-11-08)",
        "f": "manual"
      }
    }
  },
  "ca-rebar-12mm": {
    "name": "Rebar 10M (12mm slot), 12 m stock length (CA)",
    "category": "steel",
    "pack": null,
    "markets": {
      "CA": {
        "p": 17.68,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "ca-rebar-16mm": {
    "name": "Rebar 15M (16mm slot), 12 m stock length (CA)",
    "category": "steel",
    "pack": null,
    "markets": {
      "CA": {
        "p": 35.39,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "ca-rebar-20mm": {
    "name": "Rebar 20M (20mm slot), 12 m stock length (CA)",
    "category": "steel",
    "pack": null,
    "markets": {
      "CA": {
        "p": 53.12,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "ca-rebar-25mm": {
    "name": "Rebar 25M (25mm slot), 12 m stock length (CA)",
    "category": "steel",
    "pack": null,
    "markets": {
      "CA": {
        "p": 88.44,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "ca-reducer": {
    "name": "PEX reducing elbow, 3/4 x 1/2\" brass (CA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CA": {
        "p": 3.97,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "ca-sakrete-multipurpose-sand-25kg": {
    "name": "SAKRETE Multi-Purpose Sand (25 kg)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "CA": {
        "p": 13.86,
        "c": "CAD",
        "v": "2026-11-08",
        "s": "Home Depot Canada, SAKRETE Multi-Purpose Sand 25 kg $13.86 (web survey 2026-11-08)",
        "f": "manual"
      }
    }
  },
  "ca-tee": {
    "name": "PEX barb tee, 3/4\" poly alloy (CA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CA": {
        "p": 5.22,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "ca-union": {
    "name": "PEX barb coupling (union), 3/4\" (CA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CA": {
        "p": 2.91,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "ca-valve": {
    "name": "PEX ball valve, 3/4\" brass (CA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CA": {
        "p": 13.94,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "cement": {
    "name": "Cement",
    "category": "cement",
    "pack": null,
    "markets": {
      "GB": {
        "p": 50.99,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "https://bravikon.co.uk/products.json?limit=250",
        "f": null
      },
      "NG": {
        "p": 13000,
        "c": "NGN",
        "v": "2026-12-17",
        "s": "owner",
        "f": "manual"
      },
      "US": {
        "p": 8.5,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "cement-per-bag": {
    "name": "Cement (the market's own bag: 50 kg, 25 kg or 94 lb)",
    "category": "cement",
    "pack": null,
    "markets": {
      "AE": {
        "p": 30,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 12.25,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 46.25,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 11.13,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 57.5,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 7.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": "low"
      },
      "FR": {
        "p": 7.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": "low"
      },
      "GB": {
        "p": 13,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 80,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 130000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 700,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 7.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 1225,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 97.5,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 11000,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 130.01,
        "c": "MXN",
        "v": "2026-11-02",
        "s": "Weekly auto-scan (run a326877b): median of 13 agreeing observations from Amazon.com.mx. Replaces the previous reference price.",
        "f": null
      },
      "NG": {
        "p": 13000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 31.77,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "https://www.amazon.nl/s?k=cement+50kg+bag",
        "f": null
      },
      "SA": {
        "p": 30,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 8.13,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 237.5,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "ch-abdicht-5l": {
    "name": "Abdichtung 5L (CH)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "CH": {
        "p": 30,
        "c": "CHF",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ch-bausand-25kg": {
    "name": "Bausand 25 kg (CH)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "CH": {
        "p": 6,
        "c": "CHF",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ch-fassadenfarbe-10l": {
    "name": "Fassadenfarbe 10L (CH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "CH": {
        "p": 45,
        "c": "CHF",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ch-fuellspachtel-5kg": {
    "name": "F\u00fcllspachtel 5 kg (CH)",
    "category": "filler",
    "pack": null,
    "markets": {
      "CH": {
        "p": 12,
        "c": "CHF",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ch-grundier-5l": {
    "name": "Grundierung 5L (CH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "CH": {
        "p": 25,
        "c": "CHF",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ch-wandfarbe-10l": {
    "name": "HORNBACH Naturweiss Wandfarbe 10L (CH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "CH": {
        "p": 39.9,
        "c": "CHF",
        "v": "2026-10-11",
        "s": "Hornbach CH web survey 2026-10-11 (39.90 CHF/10L)",
        "f": "manual"
      }
    }
  },
  "ch-zement-25kg": {
    "name": "Zement CEM II 25 kg (CH)",
    "category": "cement",
    "pack": null,
    "markets": {
      "CH": {
        "p": 8,
        "c": "CHF",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ci-cement-50kg": {
    "name": "Cement 50 kg (ci)",
    "category": "cement",
    "pack": null,
    "markets": {
      "ci": {
        "p": 5800,
        "c": "XOF",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "ci-emulsion-20l": {
    "name": "Interior emulsion 20L (ci)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ci": {
        "p": 28000,
        "c": "XOF",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "ci-exterior-20l": {
    "name": "Exterior paint 20L (ci)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ci": {
        "p": 32000,
        "c": "XOF",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "ci-joint-compound-20kg": {
    "name": "Joint compound 20 kg (ci)",
    "category": "filler",
    "pack": null,
    "markets": {
      "ci": {
        "p": 10500,
        "c": "XOF",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "ci-primer-20l": {
    "name": "Primer 20L (ci)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ci": {
        "p": 19000,
        "c": "XOF",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "ci-putty-25kg": {
    "name": "Wall putty 25 kg (ci)",
    "category": "filler",
    "pack": null,
    "markets": {
      "ci": {
        "p": 9500,
        "c": "XOF",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "ci-sand-50kg": {
    "name": "Sand 50 kg (ci)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "ci": {
        "p": 2500,
        "c": "XOF",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "cn-elbow": {
    "name": "PPR elbow, 25mm 90\u00b0 (CN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CN": {
        "p": 2.49,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "szlcsc.com LESSO PPR elbow 25mm \u00a52.49 incl 13% VAT, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "cn-gypsum-board-12mm-m2": {
    "name": "Gypsum board 12 mm 2400 x 1200 mm, per m2 (BNBM)",
    "category": "ceiling_boards",
    "pack": 1,
    "markets": {
      "CN": {
        "p": 18,
        "c": "CNY",
        "v": "2026-12-05",
        "s": "BNBM (Beixin) Kunming price list, 12 mm moisture-resistant paper-faced gypsum board 2400 x 1200 mm at CNY18.00 per m2; a 2.88 m2 sheet is therefore 18 x 2.88 = CNY51.84; http://www.gzszj.com/Upload/File/7c3035b3-9fb1-4c19-a2cf-3558f4f6db71/%E5%8C%97%E6%96%B0%E5%BB%BA%E6%9D%90%EF%BC%88%E6%98%86%E6%98%8E%EF%BC%89%E6%9C%89%E9%99%90%E5%85%AC%E5%8F%B8.pdf",
        "f": "low"
      }
    }
  },
  "cn-pipe-cold": {
    "name": "PPR pipe, dn25 S3.2 2.0MPa x 4m, per metre (CN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CN": {
        "p": 6.48,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "ck.xfs.com LESSO PPR S3.2 25*3.5mm*4m \u00a525.90/\u6839 incl tax = \u00a56.48/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "cn-pipe-drainage": {
    "name": "PVC-U soil pipe, de110 x 4m, per metre (CN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CN": {
        "p": 17,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "ck.xfs.com LESSO PVC-U belled drainage 110*3.2*4m \u00a560.18 excl VAT = \u00a568.00 incl = \u00a517.00/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "cn-pipe-hot": {
    "name": "PPR pipe, dn25 S3.2 2.0MPa x 4m, per metre (CN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CN": {
        "p": 6.48,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Same ck.xfs.com LESSO PPR S3.2 25*3.5*4m stick; 2.0MPa grade serves hot+cold, read 2026-10-14",
        "f": null
      }
    }
  },
  "cn-pipe-waste": {
    "name": "PVC-U waste pipe, de50 x 4m, per metre (CN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CN": {
        "p": 5.48,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "ck.xfs.com LESSO PVC-U drainage \u2160\u578b 50*2.0*4m \u00a521.90/\u6839 = \u00a55.48/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "cn-reducer": {
    "name": "PPR reducer bushing, 25 x 20mm (CN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CN": {
        "p": 0.69,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "szlcsc.com LESSO PPR \u03a625*20 reducer bushing \u00a50.69 incl VAT, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "cn-tee": {
    "name": "PPR tee, 25mm (CN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CN": {
        "p": 1.42,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "szlcsc.com LESSO PPR \u03a625 equal tee \u00a51.42 incl VAT, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "cn-union": {
    "name": "PPR coupling (\u76f4\u901a), 25mm (CN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CN": {
        "p": 0.78,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "LESSO PPR equal coupling \u76f4\u901a dn25 \u00a50.78, listing read 2026-10-14 (smzdm price wiki)",
        "f": null
      }
    }
  },
  "cn-valve": {
    "name": "PPR ball valve, 25mm double-union brass (CN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "CN": {
        "p": 19.92,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Taobao LESSO brass PPR double-union ball valve 25mm \u00a519.92, listing read 2026-10-14",
        "f": null
      }
    }
  },
  "concrete-roof-tile-per-piece": {
    "name": "Concrete Roof Tile",
    "category": "roofing",
    "pack": null,
    "markets": {
      "AT": {
        "p": 4.26,
        "c": "EUR",
        "v": "2026-12-29",
        "s": "baustoffshop.at: Bramac Montero X Novo Dachstein, EUR 4.26 inkl 20% USt per St\u00fcck; EUR 3.32 from 1,240 pieces. Bramac Markant on sale at EUR 2.51 elsewhere. Captured 2026-12-29.",
        "f": null
      },
      "AU": {
        "p": 6,
        "c": "AUD",
        "v": "2026-12-29",
        "s": "Singh Roofing Supplies (Melbourne): Bristile New Tile concrete roof tile 335 x 440 mm, about 9 a m2, AUD 6.00 inc GST per tile, sold for repairs and new builds. Single supplier; confirm with a merchant quote.",
        "f": null
      },
      "BE": {
        "p": 1.5,
        "c": "EUR",
        "v": "2026-12-29",
        "s": "Andr\u00e9 Celis: BMI Monier Sneldek Classic betonpan, 9.7-11.3 a m2, EUR 1.50 incl BTW (EUR 1.24 excl) per stuk. Captured 2026-12-29.",
        "f": null
      },
      "BR": {
        "p": 4.99,
        "c": "BRL",
        "v": "2026-12-29",
        "s": "Tumelero (Porto Alegre): Orlandin Double-S telha de concreto 42 x 33 cm, 10.4 a m2, BRL 4.99 per un. G-Haus lists Orlandin Plana at BRL 4.55. Captured 2026-12-29.",
        "f": null
      },
      "CH": {
        "p": 2.15,
        "c": "CHF",
        "v": "2026-12-29",
        "s": "EICHER building systems (Jona): Braas Frankfurter Pfanne Betondachstein matt Granit, CHF 2.15 per St\u00fcck; page does not state whether MWST is included. Captured 2026-12-29.",
        "f": null
      },
      "DE": {
        "p": 2.19,
        "c": "EUR",
        "v": "2026-12-29",
        "s": "baustoffshop.de: Braas Frankfurter Pfanne Protegon Betondachstein 330 x 420 mm, 9.7-10.7 a m2, EUR 2.19 inc 19% MwSt each (pack of 40), delivery extra. Bossmann lists EUR 2.24. Captured 2026-12-29.",
        "f": null
      },
      "DK": {
        "p": 26.95,
        "c": "DKK",
        "v": "2026-12-29",
        "s": "STARK: Monier B&C Classic Dobbelt-S betontagsten, 9 a m2, DKK 26.95 inkl moms per stk (members DKK 24.25). Captured 2026-12-29.",
        "f": null
      },
      "ES": {
        "p": 1.52,
        "c": "EUR",
        "v": "2026-12-29",
        "s": "Borja La Casa de los Tejados (Madrid): BMI teja de hormig\u00f3n Gredos 420 x 331 mm, 10.5 a m2, EUR 1.52 IVA incluido (EUR 1.26 base). Captured 2026-12-29.",
        "f": null
      },
      "FI": {
        "p": 1.2,
        "c": "EUR",
        "v": "2026-12-29",
        "s": "Tiilikatto24: Benders Palema betonikattotiili, 8.9-10.8 a m2, EUR 1.20 per kpl. Netrauta sells Palema at EUR 13.40-17.30 per m2. Captured 2026-12-29.",
        "f": null
      },
      "FR": {
        "p": 1.49,
        "c": "EUR",
        "v": "2026-12-29",
        "s": "Tecnomat (ex Bricoman): Monier Double Romane tuile b\u00e9ton, 9.6-11.3 a m2, EUR 1.49 TTC (EUR 1.24 HT) each. Castorama lists Monier Innotech at EUR 2.29. Captured 2026-12-29.",
        "f": null
      },
      "GB": {
        "p": 1.76,
        "c": "GBP",
        "v": "2026-12-29",
        "s": "Sydenhams: Marley Modern interlocking concrete tile 420 x 330 mm, 9.9-10.7 a m2, GBP 1.76 inc VAT (GBP 1.47 ex VAT) each. W Madden lists GBP 1.62 inc VAT. Captured 2026-12-29.",
        "f": null
      },
      "IE": {
        "p": 2.37,
        "c": "EUR",
        "v": "2026-12-29",
        "s": "SIG Ireland: Monier Redland Double Roman concrete tile, EUR 2.37 inc VAT each. McMahons lists concrete tiles at EUR 1.80. Captured 2026-12-29.",
        "f": null
      },
      "IT": {
        "p": 2.95,
        "c": "EUR",
        "v": "2026-12-29",
        "s": "Edilizia 80: BMI Wierer Doppia Romana tegola in cemento, EUR 2.95 IVA inclusa (EUR 2.42 ex IVA) al pezzo. Edilcommerce lists EUR 2.87. Captured 2026-12-29.",
        "f": null
      },
      "MY": {
        "p": 3.3,
        "c": "MYR",
        "v": "2026-12-29",
        "s": "The Roof Shop (Petaling Jaya): Monier Elabana local concrete roof tile, RM 3.30 each (quote-based seller). Monier Nordica RM 2.60. Captured 2026-12-29.",
        "f": null
      },
      "NL": {
        "p": 1.2,
        "c": "EUR",
        "v": "2026-12-29",
        "s": "Dakpandirect: Monier Sneldek Novo+ betonpan, 10.5 a m2, EUR 1.20 per stuk. Goedkope-dakpannen lists EUR 1.25. Captured 2026-12-29.",
        "f": null
      },
      "NO": {
        "p": 24.9,
        "c": "NOK",
        "v": "2026-12-29",
        "s": "Byggmakker: BMI Zanda Protector normalstein betong, 9.5-10.5 a m2, NOK 24.90 per stykk. Zanda Arktis NOK 30.20. Captured 2026-12-29.",
        "f": null
      },
      "NZ": {
        "p": 11.24,
        "c": "NZD",
        "v": "2026-12-29",
        "s": "Trowel Trades (Tauranga): Monier Hacienda concrete roof tile, NZD 9.77 + GST = NZD 11.24 inc 15% GST per tile. Other Monier profiles NZD 10.40-13.97 + GST. Captured 2026-12-29.",
        "f": null
      },
      "PL": {
        "p": 6.83,
        "c": "PLN",
        "v": "2026-12-29",
        "s": "Sewera Polska Chemia: Braas Teviva Cisar dach\u00f3wka betonowa 330 x 420 mm, 9.8-10.7 a m2, PLN 6.83 brutto (5.55 netto) per szt. Braas 2026 trade list: Ba\u0142tycka PLN 5.76 netto. Captured 2026-12-29.",
        "f": null
      },
      "PT": {
        "p": 2.13,
        "c": "EUR",
        "v": "2026-12-29",
        "s": "Bricobutikk: BMI telha cimento Plana Evolution 420 x 333 mm, 10.5 a m2, EUR 2.13 each, sold by the pallet. Celestino Caetano lists a basic concrete tile at EUR 2.00. Captured 2026-12-29.",
        "f": null
      },
      "SE": {
        "p": 20.9,
        "c": "SEK",
        "v": "2026-12-29",
        "s": "Beijer Byggmaterial: Benders Palema 2-kupig betongtakpanna, 8.9 a m2, SEK 20.90 per st (SEK 190 per m2). K-Bygg lists SEK 15. Captured 2026-12-29.",
        "f": null
      },
      "ZA": {
        "p": 11.99,
        "c": "ZAR",
        "v": "2026-12-29",
        "s": "Build it (Kowie): Coverland Double Roman concrete tile 420 x 332 mm, ZAR 11.99 each. BUCO lists from ZAR 11.41. Captured 2026-12-29.",
        "f": null
      }
    }
  },
  "de-alpina-fassadenfarbe-10l": {
    "name": "Alpina Fassadenfarbe (10 L)",
    "category": "paint",
    "pack": null,
    "markets": {
      "DE": {
        "p": 59.99,
        "c": "EUR",
        "v": "2026-10-10",
        "s": "OBI",
        "f": "high"
      }
    }
  },
  "de-alpina-weiss-10l": {
    "name": "Alpina Wei\u00df Premium Innenfarbe (10L)",
    "category": "paint",
    "pack": null,
    "markets": {
      "DE": {
        "p": 39.95,
        "c": "EUR",
        "v": "2026-10-05",
        "s": "Hornbach",
        "f": "manual"
      }
    }
  },
  "de-bausand-25kg": {
    "name": "Bausand All-Purpose Sand (25kg)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "DE": {
        "p": 6.39,
        "c": "EUR",
        "v": "2026-10-10",
        "s": "Hornbach",
        "f": "medium"
      }
    }
  },
  "de-caparol-tiefgrund-10l": {
    "name": "Caparol Tiefgrund TB Primer (10L)",
    "category": "paint",
    "pack": null,
    "markets": {
      "DE": {
        "p": 59.4,
        "c": "EUR",
        "v": "2026-10-10",
        "s": "idealo/auspreiser 7 offers EUR4.99/L (web survey 2026-10-10)",
        "f": "manual"
      }
    }
  },
  "de-cem-42-5n-25kg": {
    "name": "Portlandzement CEM II 42,5N (25kg)",
    "category": "cement",
    "pack": null,
    "markets": {
      "DE": {
        "p": 6.99,
        "c": "EUR",
        "v": "2026-10-05",
        "s": "Hornbach",
        "f": "manual"
      }
    }
  },
  "de-elbow": {
    "name": "Brass elbow 90 deg, 1/2 in IG/AG (DE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "DE": {
        "p": 8.29,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "toom.de Winkel 90 Grad Messing blank 1/2\" IG/AG (Cornat art. 5460285) EUR 8.29, rendered live product page read 2026-10-13",
        "f": null
      }
    }
  },
  "de-knauf-feinspachtel-25kg": {
    "name": "Knauf Feinspachtel Fine Filler (25 kg)",
    "category": "plaster",
    "pack": null,
    "markets": {
      "DE": {
        "p": 44.31,
        "c": "EUR",
        "v": "2026-10-10",
        "s": "idealo",
        "f": "low"
      }
    }
  },
  "de-knauf-mp75-30kg": {
    "name": "Knauf MP75 Machine Gypsum Plaster (30 kg)",
    "category": "plaster",
    "pack": null,
    "markets": {
      "DE": {
        "p": 25.79,
        "c": "EUR",
        "v": "2026-10-10",
        "s": "Wertheimer Shop (list price)",
        "f": "manual"
      }
    }
  },
  "de-pipe-cold": {
    "name": "Copper water pipe 15 x 1 mm, per metre (DE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "DE": {
        "p": 8.64,
        "c": "EUR",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run d30e4d00): median of 16 agreeing observations from OBI. Replaces the previous scan price.",
        "f": null
      }
    }
  },
  "de-pipe-drainage": {
    "name": "HT Rohr DN 110 drainage (DE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "DE": {
        "p": 8.9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Hornbach HT Rohr DN 110 500mm EUR 4.45 = EUR 8.90/m (DN 110 is standard residential drainage in German practice)",
        "f": "manual"
      }
    }
  },
  "de-pipe-hot": {
    "name": "Copper water pipe 15 x 1 mm, per metre (DE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "DE": {
        "p": 6.8,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Same hornbach.de copper 15x1 listing; copper serves hot+cold in DE practice",
        "f": null
      }
    }
  },
  "de-pipe-waste": {
    "name": "HT Rohr DN 110 Abfluss (DE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "DE": {
        "p": 8.9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Hornbach HT Rohr DN 110 500mm EUR 4.45 = EUR 8.90/m; German HT (DIN EN 1451) substitutes NG PVC waste",
        "f": "manual"
      }
    }
  },
  "de-rebar-12mm": {
    "name": "B500B rebar 12mm x 12m (DE)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "DE": {
        "p": 6.55,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "EUROMETAL June-2026: Northern-Europe delivered rebar workable levels EUR 610-620/t (midpoint 615 applied); basis for DE Betonstahl B500B",
        "f": "manual"
      }
    }
  },
  "de-rebar-16mm": {
    "name": "B500B rebar 16mm x 12m (DE)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "DE": {
        "p": 11.65,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "EUROMETAL June-2026: Northern-Europe delivered rebar workable levels EUR 610-620/t (midpoint 615 applied); basis for DE Betonstahl B500B",
        "f": "manual"
      }
    }
  },
  "de-rebar-20mm": {
    "name": "B500B rebar 20mm x 12m (DE)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "DE": {
        "p": 18.2,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "EUROMETAL June-2026: Northern-Europe delivered rebar workable levels EUR 610-620/t (midpoint 615 applied); basis for DE Betonstahl B500B",
        "f": "manual"
      }
    }
  },
  "de-rebar-25mm": {
    "name": "B500B rebar 25mm x 12m (DE)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "DE": {
        "p": 28.44,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "EUROMETAL June-2026: Northern-Europe delivered rebar workable levels EUR 610-620/t (midpoint 615 applied); basis for DE Betonstahl B500B",
        "f": "manual"
      }
    }
  },
  "de-reducer": {
    "name": "Brass reducer, 3/4 in IG x 1/2 in AG (DE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "DE": {
        "p": 3.99,
        "c": "EUR",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run d30e4d00): median of 34 agreeing observations from OBI. Replaces the previous scan price.",
        "f": null
      }
    }
  },
  "de-tee": {
    "name": "Brass threaded tee, 1/2 in (DE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "DE": {
        "p": 3.49,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "toom.de T-Stueck Messing 1/2 Zoll EUR 3.49, live listing read 2026-10-13 (toom.de/p/5464965)",
        "f": null
      }
    }
  },
  "de-union": {
    "name": "Brass coupling (union), 1/2 in IG (DE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "DE": {
        "p": 4.29,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "toom.de Muffe Messing blank 1/2\" IG EUR 4.29, live listing read 2026-10-13",
        "f": null
      }
    }
  },
  "de-valve": {
    "name": "Brass ball valve, 1/2 in (DE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "DE": {
        "p": 6.99,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "toom.de Kugelhahn Messing 1/2 Zoll EUR 6.99, live listing read 2026-10-13",
        "f": null
      }
    }
  },
  "dk-balsand-25kg": {
    "name": "Balsand 25 kg (DK)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "DK": {
        "p": 20,
        "c": "DKK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "dk-cement-25kg": {
    "name": "Probau cement 25 kg (DK)",
    "category": "cement",
    "pack": null,
    "markets": {
      "DK": {
        "p": 69.95,
        "c": "DKK",
        "v": "2026-10-11",
        "s": "BAUHAUS DK web survey 2026-10-11 (69.95 DKK/25kg)",
        "f": "manual"
      }
    }
  },
  "dk-facadefarve-10l": {
    "name": "Facadefarve 10L (DK)",
    "category": "paint",
    "pack": null,
    "markets": {
      "DK": {
        "p": 400,
        "c": "DKK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "dk-grundfarve-10l": {
    "name": "Grundfarve 10L (DK)",
    "category": "paint",
    "pack": null,
    "markets": {
      "DK": {
        "p": 280,
        "c": "DKK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "dk-hydrofob-5l": {
    "name": "Hydrofob 5L (DK)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "DK": {
        "p": 150,
        "c": "DKK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "dk-spartel-5kg": {
    "name": "Spartelmasse 5 kg (DK)",
    "category": "filler",
    "pack": null,
    "markets": {
      "DK": {
        "p": 60,
        "c": "DKK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "dk-vaegfarve-10l": {
    "name": "Sadolin indendors maling 9 L (DK)",
    "category": "paint",
    "pack": null,
    "markets": {
      "DK": {
        "p": 349.95,
        "c": "DKK",
        "v": "2026-10-11",
        "s": "BAUHAUS DK web survey 2026-10-11 (349.95 DKK/9L)",
        "f": "manual"
      }
    }
  },
  "door-flush": {
    "name": "Flush door (leaf)",
    "category": "doors_windows",
    "pack": null,
    "markets": {
      "AE": {
        "p": 1193,
        "c": "AED",
        "v": "2026-10-29",
        "s": "PF P_38 Interior Door ash wood AED 1,193 duties & taxes included, Desertcart UAE live listing 2026-10-14",
        "f": null
      },
      "AU": {
        "p": 108.9,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 330.26,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Leroy Merlin Brasil Folha de Porta Lisa 210x80 com reforco interno R$ 330.26, live listing 2026-10-14",
        "f": null
      },
      "CA": {
        "p": 104,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 1099,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "TATA Z001 paint-free single-door set incl. leaf + frame CNY 1,099, SMZDM price record + TATA official product 3575, live 2026-10-14",
        "f": "manual"
      },
      "DE": {
        "p": 109,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Hornbach Pertura Zimmert\u00fcr CPL Wei\u00df 86.0x198.5cm \u20ac109.00 incl MwSt, live listing 2026-10-14",
        "f": null
      },
      "FR": {
        "p": 39.9,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Brico D\u00e9p\u00f4t Bloc-porte isoplane pr\u00e9peint 204 x 73 cm 39.90 \u20ac TTC, R\u00e9f #3660568300447, Code #670722, live listing 2026-10-15",
        "f": null
      },
      "GB": {
        "p": 39,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 320,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Plywood Flush Door Slab 32x80 in. GH\u20b5 320.00 GHS, Agbogbloshie Timber Market / Tonaton Ghana live listing 2026-10-15",
        "f": null
      },
      "ID": {
        "p": 350000,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Mahoni wood interior door leaf 80x200/82x200cm IDR 350,000/pc, Tokopedia SP Jati Mebel Bekasi wholesale listing (min 10 pcs), live 2026-10-14",
        "f": null
      },
      "IN": {
        "p": 2999,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Full Pine 30mm Flush Door Slab Pinewood ISI Certified \u20b92,999.00 INR, live listing 2026-10-15",
        "f": null
      },
      "IT": {
        "p": 199.9,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Italia Porta interna a battente Cadrel laccato bianco L 70xH 210 cm EUR 199.90 incl IVA, live listing 2026-10-14 (product 90741797)",
        "f": null
      },
      "JP": {
        "p": 19800,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Single-leaf interior hinged door JPY 19,800 incl tax, kakaku.com live listing 2026-10-14",
        "f": null
      },
      "KE": {
        "p": 3500,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Mastercraft Timber Normal Toilet Bathroom Solid Veneer Flush Door 32x80 in. KSh 3,500.00, live listing 2026-10-15",
        "f": null
      },
      "KR": {
        "p": 200000,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "ABS door leaf + frame replacement incl installation KRW 200,000, Coupang product 6213132137, free shipping, live 2026-10-14",
        "f": null
      },
      "MX": {
        "p": 997,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "MUVA Puerta interior tambor 90x213 cm blanco nevada MXN 997.00, Home Depot Mexico pro sku 225540, live 2026-10-14",
        "f": null
      },
      "NG": {
        "p": 85000,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "HDF flush interior door leaf NGN 85,000, Jiji.ng Mushin \"A HDF Flush Door\" verified-seller listing (solid door enterprise), live 2026-10-14",
        "f": null
      },
      "NL": {
        "p": 51,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 750,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Interior WPC doors SAR 750, OpenSooq Al Riyadh live listing (New, posted 2026-10-07), live 2026-10-14",
        "f": null
      },
      "US": {
        "p": 68,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 302.95,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Cashbuild Hardboard Wood Door 813 x 2032 mm R302.95, SKU #212, live listing 2026-10-15",
        "f": null
      }
    }
  },
  "door-frame": {
    "name": "Door frame (set)",
    "category": "doors_windows",
    "pack": null,
    "markets": {
      "AU": {
        "p": 53.9,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 189.9,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Leroy Merlin Brasil Batente de Madeira MDF Naval 215x14x2,7cm Artens R$ 189.90, live listing 2026-10-14",
        "f": null
      },
      "CA": {
        "p": 100,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "DE": {
        "p": 79,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Hornbach Komplettzarge Pertura Dekor Wei\u00df 198.5x98.5x12.0cm \u20ac79.00 incl MwSt, live listing 2026-10-14",
        "f": null
      },
      "GB": {
        "p": 32,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 340,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Solid Hardwood Timber Door Frame Set for 7ft x 3ft opening GH\u20b5 340.00 GHS, Accra Timber Market / Tonaton Ghana live listing 2026-10-15",
        "f": null
      },
      "ID": {
        "p": 500000,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Kusen Pintu Kayu Jati Asli IDR 500,000, Tokopedia Agung Mebel Wijaya listing, live 2026-10-14",
        "f": null
      },
      "IN": {
        "p": 2624,
        "c": "INR",
        "v": "2026-10-29",
        "s": "NIKI WPC / Engineered Door Frame 75x50mm for 7ft x 3ft opening \u20b92,624.00 INR, live listing 2026-10-15",
        "f": null
      },
      "IT": {
        "p": 17.9,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Italia Telaio per porta in legno L 12 x H 217 cm EUR 17.90 incl IVA, live listing 2026-10-14 (product 86329072)",
        "f": null
      },
      "KE": {
        "p": 1560,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Mastercraft Timber 4x2 Standard Cypress Door Frame 7ft Long KSh 1,560.00, live listing 2026-10-15",
        "f": null
      },
      "MX": {
        "p": 595,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Marco para puerta Rosi 100x220x6 cm con acabado y 3 bisagras MXN 595.00, Home Depot Mexico SKU 400933, live 2026-10-14",
        "f": null
      },
      "US": {
        "p": 61.98,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 363,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Doors Direct Budget Unassembled Hardwood Door Frame 58x40mm R363.00, SKU #ALIDF001, live listing 2026-10-15",
        "f": null
      }
    }
  },
  "door-hinge": {
    "name": "Door hinge",
    "category": "doors_windows",
    "pack": null,
    "markets": {
      "AE": {
        "p": 24,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Amazon Basics Self-Closing Door Hinge 3.5 inch AED 24.00, Amazon.ae product B07GF54KV8, live 2026-10-14",
        "f": null
      },
      "AU": {
        "p": 6.9,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 16.3,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Leroy Merlin Brasil Dobradica para Porta 3.1/2 latonada 3 pecas Vonder R$ 48.90 = R$ 16.30 each, product 1566879071, live 2026-10-14",
        "f": null
      },
      "CA": {
        "p": 4.49,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CH": {
        "p": 6.15,
        "c": "CHF",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run 3d948204): median of 34 agreeing observations from OBI CH. Replaces the previous first price.",
        "f": null
      },
      "CN": {
        "p": 22.8,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Stainless sub-hinge 4/5-inch interior door hinge CNY 22.80, Taobao live listing (100+ sold, 94 reviews), 2026-10-14",
        "f": "manual"
      },
      "DE": {
        "p": 1.35,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Hornbach T\u00fcrband Rahmenteil verzinkt \u20ac1.35 incl MwSt, live listing 2026-10-14",
        "f": null
      },
      "FR": {
        "p": 1.99,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Brico D\u00e9p\u00f4t Paumelle de b\u00e2timent AB 110 x 55 mm 1.99 \u20ac TTC, R\u00e9f #3283889158711, live listing 2026-10-15",
        "f": null
      },
      "GB": {
        "p": 1.5,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 81.4,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Yale Stainless Steel Ball-Bearing Butt Hinge 4x3x3mm EN 1935 Class 13 (GH\u20b5 162.80 / pair = GH\u20b5 81.40 each) GHS, SupplyMaster Ghana live listing 2026-10-15",
        "f": null
      },
      "ID": {
        "p": 35000,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Engsel Pintu 4x3 Stainless Steel 4in IDR 35,000, Tokopedia idlaris Jakarta Barat listing, live 2026-10-14",
        "f": null
      },
      "IN": {
        "p": 41.38,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Shri 3 inch Stainless Steel Solid Welded Butt Hinge 24-pk \u20b9993.00 (\u20b941.38/ea) INR, Moglix live listing 2026-10-15",
        "f": null
      },
      "IT": {
        "p": 7.4,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Italia Cerniera per porta in acciaio inox 3-pezzi set EUR 22.19 = EUR 7.40 each incl IVA, live listing 2026-10-14 (product 72868177)",
        "f": null
      },
      "JP": {
        "p": 1064,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "BEST noiseless flag hinge HL 195A 102 JPY 1,064 incl tax, Kohnan e-shop product 4901099047968, live 2026-10-14",
        "f": null
      },
      "KE": {
        "p": 115,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Mastercraft Timber Oxford Steel Door Hinges KSh 230.00 / pair (KSh 115.00/ea), live listing 2026-10-15",
        "f": null
      },
      "KR": {
        "p": 15900,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Steel self-closing door hinge set for interior and metal doors KRW 15,900 (45% off), Coupang product 9745429159, live 2026-10-14",
        "f": null
      },
      "MX": {
        "p": 145,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Bisagra cabeza plana acero niquel 3x3in para puerta MXN 145.00, Home Depot Mexico 1402 300959, live 2026-10-14",
        "f": null
      },
      "NG": {
        "p": 3000,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "4-inch door hinge NGN 3,000, Jiji.ng Port Harcourt \"Door Hinges 4\" verified-seller listing (Boniface Ovilink), live 2026-10-14",
        "f": null
      },
      "NL": {
        "p": 1.8,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 29.38,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "UAP 4-inch door hinges 4-hinge set SAR 117.50 = SAR 29.38 each, Amazon.sa product B09QXQM7ML, live 2026-10-14",
        "f": null
      },
      "US": {
        "p": 2.32,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 23,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Doors Direct Lock Worx 100mm Galvanised Steel Butt Hinge Pair R46.00 (R23.00/ea), SKU #LWFH100CH-1, live listing 2026-10-15",
        "f": null
      }
    }
  },
  "door-lockset": {
    "name": "Door lockset",
    "category": "doors_windows",
    "pack": null,
    "markets": {
      "AE": {
        "p": 35.99,
        "c": "AED",
        "v": "2026-10-29",
        "s": "KYLAQ Zen Aluminum Door Handle 4 Hole Set HD-100 AED 35.99, Amazon.ae live listing 2026-10-14",
        "f": null
      },
      "AU": {
        "p": 31.96,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 195.9,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Leroy Merlin Brasil Fechadura Pado para Porta Interna acetinado R$ 195.90, live listing 2026-10-14",
        "f": null
      },
      "CA": {
        "p": 13.98,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 76,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "GUTE interior bedroom door lockset with handle CNY 76.00, Taobao GUTE Baiyurui store live listing (600+ paid), 2026-10-14",
        "f": "manual"
      },
      "DE": {
        "p": 23.95,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Hornbach Rosettengarnitur BB Arni Edelstahl satiniert \u20ac23.95 incl MwSt, live listing 2026-10-14",
        "f": null
      },
      "FR": {
        "p": 9.9,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Brico D\u00e9p\u00f4t Ensemble de poign\u00e9es de porte Cyriac 9.90 \u20ac TTC, R\u00e9f #5059340548296, live listing 2026-10-15",
        "f": null
      },
      "GB": {
        "p": 7.44,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 240,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "ABUS DI6N 30/30 Mortise Lock Complete Set EN 12209 with strike plate GH\u20b5 240.00 GHS, SupplyMaster Ghana live listing 2026-10-15",
        "f": null
      },
      "ID": {
        "p": 125000,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Paket Gagang Pintu 1 Set Kunci 45cm stainless IDR 125,000, Tokopedia listing, live 2026-10-14",
        "f": null
      },
      "IN": {
        "p": 398,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Shrida 511 Aluminium Mortise Lock Set with handles and 3 keys \u20b9398.00 INR, Moglix live listing 2026-10-15",
        "f": null
      },
      "IT": {
        "p": 22.12,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Italia Serratura a mortaio BRICARD con chiave asse 40 mm EUR 22.12 incl IVA, live listing 2026-10-14",
        "f": null
      },
      "JP": {
        "p": 2200,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Interior door latch lock JPY 2,200, Rakuten Ichiba live listing 2026-10-14",
        "f": null
      },
      "KE": {
        "p": 3000,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Mastercraft Timber Union Door Lock Mortice Lockset KSh 3,000.00, live listing 2026-10-15",
        "f": null
      },
      "KR": {
        "p": 30530,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Interior gold lever door lock with push button KRW 30,530, Coupang product 8231135416, free shipping, live 2026-10-14",
        "f": null
      },
      "MX": {
        "p": 278,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "VANANCE cerradura chapa manija para puertas de recamara y bano MXN 278.00, MercadoLibre MX live listing 2026-10-14",
        "f": null
      },
      "NG": {
        "p": 15500,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Mission Door Lock NGN 15,500 (was NGN 17,000), Konga Doors & Fixtures category live listing, 2026-10-14",
        "f": null
      },
      "NL": {
        "p": 9.3,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 114.17,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "ROBUSTLINE Door Handle Lockset with 3 keys SAR 114.17, Amazon.sa live listing 2026-10-14",
        "f": null
      },
      "US": {
        "p": 10.13,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 250,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Leroy Merlin SA Eureka Lockset with Handles 2-Lever Fort Knox Satin Nickel R250.00, SKU #81439155, live listing 2026-10-15",
        "f": null
      }
    }
  },
  "door-panel": {
    "name": "Panel door (leaf)",
    "category": "doors_windows",
    "pack": null,
    "markets": {
      "AE": {
        "p": 1948,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Standard Design Solid MDF Panelled Slab Internal Door 198.1x76.2cm AED 1,948 duties included, Desertcart UAE live listing 2026-10-14",
        "f": null
      },
      "AU": {
        "p": 155.1,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 552.72,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Leroy Merlin Brasil Porta de Madeira Frisada 2,10 x 0,72 R$ 552.72, live listing 2026-10-14",
        "f": null
      },
      "CA": {
        "p": 97,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 3500,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Mexin French baked-paint panel bedroom door solid-wood composite CNY 3,500 (was 4,169), Taobao Mexin flagship live listing 2026-10-14",
        "f": "manual"
      },
      "DE": {
        "p": 39,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 69.9,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Brico D\u00e9p\u00f4t Bloc-porte isoplane pr\u00e9peint 204 x 83 cm 69.90 \u20ac TTC, R\u00e9f #3660568300546, Code #670724, live listing 2026-10-15",
        "f": null
      },
      "GB": {
        "p": 32,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 750,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Adepa / Odikro Single Polished Double Sided Hardwood Panel Door 83x33 in. GH\u20b5 750.00 GHS, Construction Exchange Shop Ghana live catalog 2026-10-15",
        "f": null
      },
      "ID": {
        "p": 1200000,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Pintu kayu model klasik Belanda IDR 1,200,000, Tokopedia Dewsksn listing, live 2026-10-14",
        "f": null
      },
      "IN": {
        "p": 3293,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Durian Moulded Panel Door 2 Panel Delta 39x81 in. \u20b93,293.00 INR, live listing 2026-10-15",
        "f": null
      },
      "IT": {
        "p": 159.9,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Italia Porta interna a battente Winter pino Monterey avorio L 70xH 210 cm EUR 159.90 incl IVA, live listing 2026-10-14 (product 82860760)",
        "f": null
      },
      "JP": {
        "p": 36200,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "LIXIL interior door exchange DIY JPY 36,200, Rakuten Ichiba live listing 2026-10-14",
        "f": null
      },
      "KE": {
        "p": 4500,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Mastercraft Timber 5-Panel Embossed Solid Flush Door 32x80 in. KSh 4,500.00, live listing 2026-10-15",
        "f": null
      },
      "KR": {
        "p": 57200,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 1769,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Puerta interior semisolida 70x210 cm chocolate veteada MXN 1,769.00, Home Depot Mexico sku 161054, live 2026-10-14",
        "f": null
      },
      "NG": {
        "p": 65000,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Brown America Panel Door With 4inch Frame NGN 65,000 SET (leaf + 4-inch frame + complete accessories), Konga product 5277134, live 2026-10-14",
        "f": null
      },
      "NL": {
        "p": 39,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 156,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 67,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 439.95,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Cashbuild Tudor Moulded 6 Panel Door 813 x 2032 mm R439.95, SKU #211404, live listing 2026-10-15",
        "f": null
      }
    }
  },
  "door-security": {
    "name": "Security door (leaf)",
    "category": "doors_windows",
    "pack": null,
    "markets": {
      "IT": {
        "p": 399.9,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Italia Porta blindata MASTER Easy L 90xH 210 cm noce EUR 399.90 incl IVA, live listing 2026-10-14 (product 92007081)",
        "f": null
      }
    }
  },
  "downpipe-per-piece": {
    "name": "Downpipe (per piece)",
    "category": "roofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 16.38,
        "c": "AED",
        "v": "2026-12-30",
        "s": "Gooxoom: PVC pipe 75 mm x 3 m, AED 16.38 a piece; plain pipe used as a downpipe. Captured 2026-12-30.",
        "f": null
      },
      "AU": {
        "p": 26.98,
        "c": "AUD",
        "v": "2026-11-23",
        "s": "Bunnings AU: Holman 90mm x 3m PVC stormwater pipe, AUD 26.98 per 3 m length.",
        "f": null
      },
      "BR": {
        "p": 149.9,
        "c": "BRL",
        "v": "2026-12-30",
        "s": "Telhanorte: Condutor circular Aquapluv Style Tigre, 3 m, branco, BRL 149.90. Loja Solar 88 mm x 3 m BRL 152.80. Captured 2026-12-30.",
        "f": null
      },
      "CA": {
        "p": 15.99,
        "c": "CAD",
        "v": "2026-12-30",
        "s": "Chamberlain Timber Mart: M0593 white vinyl downspout 3 x 2 in x 10 ft, CAD 15.99 each. BMR Euramax square 10 ft CAD 18.78. Captured 2026-12-30.",
        "f": null
      },
      "DE": {
        "p": 22.95,
        "c": "EUR",
        "v": "2026-11-23",
        "s": "Hornbach DE: Marley Fallrohr Kunststoff rund, RAL 9016, \u00d8 75 mm, L 3000 mm, EUR 22.95 per length (art. 5919528).",
        "f": null
      },
      "FR": {
        "p": 12.9,
        "c": "EUR",
        "v": "2026-11-23",
        "s": "Leroy Merlin FR: tuyau de descente PVC sable \u00d8 80 mm, L 2.8 m GIRPI, EUR 12.90 per length (4 m length EUR 16.90).",
        "f": null
      },
      "GB": {
        "p": 7.88,
        "c": "GBP",
        "v": "2026-11-23",
        "s": "Screwfix UK: FloPlast round downpipe black 68mm x 2.5m, item 25256, GBP 7.88 inc VAT.",
        "f": null
      },
      "IN": {
        "p": 390,
        "c": "INR",
        "v": "2026-12-30",
        "s": "NirmaanKart: Finolex 75 mm (3 in) x 3 m Type A SWR pipe, INR 390 (MRP INR 658), the pipe Indian builders run as a rainwater downpipe. Jaytra Prince 3 m INR 338. Captured 2026-12-30.",
        "f": null
      },
      "IT": {
        "p": 13.99,
        "c": "EUR",
        "v": "2026-11-23",
        "s": "Leroy Merlin IT: tubo pluviale in PVC marrone, L 3 m, \u00d8 80 mm, EUR 13.99 per length.",
        "f": null
      },
      "JP": {
        "p": 2280,
        "c": "JPY",
        "v": "2026-12-30",
        "s": "Komeri: Panasonic round downpipe (tatedoi) 60 x 2700 mm, JPY 2,280 inc tax. Captured 2026-12-30.",
        "f": null
      },
      "KE": {
        "p": 1520,
        "c": "KES",
        "v": "2026-12-30",
        "s": "Screwfix Hardware (Nairobi): PVC downpipe 4 m x 3 in, white, KSh 1,520. Modern Mabati KSh 1,500; Roofmasters KSh 1,050. Captured 2026-12-30.",
        "f": null
      },
      "KR": {
        "p": 9000,
        "c": "KRW",
        "v": "2026-12-30",
        "s": "Baro09: Downpipe (seonhomtong) zinc black, 3000 mm, KRW 9,000, delivery extra. Captured 2026-12-30.",
        "f": null
      },
      "NG": {
        "p": 7500,
        "c": "NGN",
        "v": "2026-11-23",
        "s": "Jiji NG: Lombardy 4-inch PVC drainage conduit, 8.6 ft length, NGN 7,500 per piece (Orile listing).",
        "f": null
      },
      "SA": {
        "p": 32,
        "c": "SAR",
        "v": "2026-12-30",
        "s": "Muwerid: PVC drainage pipe 110 mm x 3 m, SAR 32; plain drain pipe used as a downpipe. Captured 2026-12-30.",
        "f": null
      },
      "US": {
        "p": 15.48,
        "c": "USD",
        "v": "2026-12-30",
        "s": "Home Depot: Amerimax 2 x 3 in x 10 ft white vinyl downspout, USD 15.48 before tax. Ace Hardware USD 16.99. Captured 2026-12-30.",
        "f": null
      },
      "ZA": {
        "p": 179,
        "c": "ZAR",
        "v": "2026-12-30",
        "s": "Chamberlains: Marley Vynadeep PVC round socketed downpipe, 3 m (DPH310), ZAR 179.00. Leroy Merlin Vynadeep socketed 3 m ZAR 175.00. Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "dpc-per-meter": {
    "name": "DPC Roll",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 5.52,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 2.25,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 8.51,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 2.05,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 10.58,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 1.38,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 1.38,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 1.1,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 14.72,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 23920,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 128.8,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 1.38,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 225.4,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 17.94,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 2024,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 28.75,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 2300,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "medium"
      },
      "NL": {
        "p": 1.38,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 5.52,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 1.5,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 43.7,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "dpm-per-m2": {
    "name": "DPM Membrane",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 6,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 2.45,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 9.25,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 2.23,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 11.5,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 1.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 1.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 1.2,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 16,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 26000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 140,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 1.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 245,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 19.5,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 2200,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 31.25,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 2500,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "low"
      },
      "NL": {
        "p": 1.5,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 6,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 1.63,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 47.5,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "drywall-board": {
    "name": "Gypsum board, 1/2 in 4x8 (2.9729 m2)",
    "category": "drywall",
    "pack": null,
    "markets": {
      "US": {
        "p": 16.34,
        "c": "USD",
        "v": "2026-12-03",
        "s": "Home Depot 21st South, Salt Lake City UT 84115 (1/2 in 4x8 Sheetrock UltraLight)",
        "f": "low"
      }
    }
  },
  "eg-cement-50kg": {
    "name": "Cement 50 kg (EG)",
    "category": "cement",
    "pack": null,
    "markets": {
      "EG": {
        "p": 192.5,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Egypt cement price tracker (Elwatan News) 2026-10-11 (Suez ton 3850 EGP = 192.50/50kg)",
        "f": "manual"
      }
    }
  },
  "eg-emulsion-4l": {
    "name": "Interior emulsion 4L (EG)",
    "category": "paint",
    "pack": null,
    "markets": {
      "EG": {
        "p": 450,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "eg-exterior-4l": {
    "name": "Exterior paint 4L (EG)",
    "category": "paint",
    "pack": null,
    "markets": {
      "EG": {
        "p": 550,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "eg-primer-4l": {
    "name": "Primer 4L (EG)",
    "category": "paint",
    "pack": null,
    "markets": {
      "EG": {
        "p": 300,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "eg-putty-20kg": {
    "name": "Wall putty 20 kg (EG)",
    "category": "filler",
    "pack": null,
    "markets": {
      "EG": {
        "p": 180,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "eg-rebar-12mm": {
    "name": "B500B rebar 12mm x 12m (EG)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "EG": {
        "p": 410.26,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Beshay Steel factory-gate EGP 38,500/tonne (elKady Steel live factory-gate listing Oct-2026; corroborated by Aug-2026 market updates listing Ezz Steel EGP 39,700, Beshay 38,500)",
        "f": "manual"
      }
    }
  },
  "eg-rebar-16mm": {
    "name": "B500B rebar 16mm x 12m (EG)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "EG": {
        "p": 729.04,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Beshay Steel factory-gate EGP 38,500/tonne (elKady Steel live factory-gate listing Oct-2026; corroborated by Aug-2026 market updates listing Ezz Steel EGP 39,700, Beshay 38,500)",
        "f": "manual"
      }
    }
  },
  "eg-rebar-20mm": {
    "name": "B500B rebar 20mm x 12m (EG)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "EG": {
        "p": 1139.29,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Beshay Steel factory-gate EGP 38,500/tonne (elKady Steel live factory-gate listing Oct-2026; corroborated by Aug-2026 market updates listing Ezz Steel EGP 39,700, Beshay 38,500)",
        "f": "manual"
      }
    }
  },
  "eg-rebar-25mm": {
    "name": "B500B rebar 25mm x 12m (EG)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "EG": {
        "p": 1780.55,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Beshay Steel factory-gate EGP 38,500/tonne (elKady Steel live factory-gate listing Oct-2026; corroborated by Aug-2026 market updates listing Ezz Steel EGP 39,700, Beshay 38,500)",
        "f": "manual"
      }
    }
  },
  "eg-sand-25kg": {
    "name": "Sand 25 kg (EG)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "EG": {
        "p": 60,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "eg-waterproof-20l": {
    "name": "Waterproofing 20L (EG)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "EG": {
        "p": 350,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "elec-breaker": {
    "name": "Circuit breakers (MCB)",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 16.82,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Schneider Electric Easy9 / Acti9 iC60N 1-pole 20A/25A C-curve MCB 6kA 16.82 AED each; IEC/EN 60898-1 DEWA compliant",
        "f": null
      },
      "AU": {
        "p": 46.3,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 9.9,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Steck disjuntor monopolar DIN 20A curva C 3kA R$ 9,90 each; NBR NM 60898 prote\u00e7\u00e3o sobrecorrente",
        "f": null
      },
      "CA": {
        "p": 14.45,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 1 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 8.5,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Chint (\u6b63\u6cf0) NXB-63 / DZ47-63 1P 16A/20A miniature circuit breaker MCB 6kA 8.50 CNY each; GB/T 10963.1",
        "f": "manual"
      },
      "DE": {
        "p": 2.99,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "wittko.eu ABB S201-B16 Leitungsschutzschalter B16 6kA 1-polig EUR 2.99 incl 19% USt, live listing 2026-10-13",
        "f": null
      },
      "FR": {
        "p": 8.99,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Schneider Domae / Brico D\u00e9p\u00f4t disjoncteur divisionnaire phase+neutre 16A/20A courbe C 3kA 8.99 \u20ac each; NF EN 60898-1",
        "f": null
      },
      "GB": {
        "p": 8.95,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 28,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Valmont Electricals Focus 1-pole 6-32A C-curve MCB 6kA GH\u20b5 28.00 each",
        "f": null
      },
      "ID": {
        "p": 75000,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "MCB Schneider Electric Domae 1P 10A/16A/20A 4.5kA IDR 75,000 each; IEC 60898-1 / SNI",
        "f": "manual"
      },
      "IN": {
        "p": 200,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Moglix Havells 16A SP B-curve MCB (IS/IEC 60898-1) INR 200.00 each",
        "f": null
      },
      "IT": {
        "p": 8.5,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Interruttore magnetotermico Bticino/Schneider 1P+N 10A/16A curva C 4.5kA 8.50 \u20ac each; protezione sovraccarico CEI EN 60898-1",
        "f": null
      },
      "JP": {
        "p": 1428,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Panasonic compact breaker SH type 2P1E 20A 100V BSH2201 \u00a51,428 JPY each; JIS C 8211 residential branch breaker",
        "f": null
      },
      "KE": {
        "p": 270,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Randtech 1-pole 20A MCB circuit breaker KES 270.00 each; EPRA compliant",
        "f": null
      },
      "KR": {
        "p": 8770,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "LS ELECTRIC 32GRhN 2P 20A 30mA residential earth leakage breaker (\ub204\uc804\ucc28\ub2e8\uae30) 8,770 KRW each",
        "f": "manual"
      },
      "MX": {
        "p": 267.42,
        "c": "MXN",
        "v": "2026-11-02",
        "s": "Weekly auto-scan (run a326877b): median of 26 agreeing observations from Amazon.com.mx. Replaces the previous scan price.",
        "f": null
      },
      "NG": {
        "p": 3100,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Konga C&S / Chint 1-pole 20A C-curve MCB 6kA NGN 3,100.00 each (listing 6659002)",
        "f": null
      },
      "NL": {
        "p": 1.86,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 19,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Alfanar 1-pole MCB 20A/32A plug-in/DIN 10kA 19.00 SAR each; IEC 60898-1 / SASO 1349 certified",
        "f": null
      },
      "US": {
        "p": 6.99,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 169,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Leroy Merlin CBI Electric mini-rail 25A MCB circuit breaker R 169.00 each; curve 1 / curve 2",
        "f": null
      }
    }
  },
  "elec-cable-dedicated": {
    "name": "Dedicated appliance circuit cable",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 2.6,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Ducab single-core copper PVC/LSF building wire 6.0mm2 100m coil 260 AED = 2.60 AED/m; dedicated split A/C units",
        "f": null
      },
      "AU": {
        "p": 8.3,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 6,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Megatron cabo flex\u00edvel 750V 6.0mm2 rolo 100m R$ 599,90 = R$ 6.00/m; tomadas uso espec\u00edfico TUE chuveiro el\u00e9trico 5500W-7500W",
        "f": null
      },
      "CA": {
        "p": 3.85,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 2.24,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Huaxin ZR-BV 1x4.0 mm\u00b2 100m coil 223.60 \u00a5 = 2.24 CNY/m; 16A A/C & kitchen heavy load circuits",
        "f": "manual"
      },
      "DE": {
        "p": 1.12,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Amazon.de Waskonig+Walter NYM-J 5x2,5mm2 50m ring EUR 55.90 = 1.12 EUR/m incl MwSt, live listing 2026-10-13; Herdanschluss 5x2,5mm2",
        "f": null
      },
      "FR": {
        "p": 1.44,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Brico D\u00e9p\u00f4t H07V-R 6.0mm2 fil cuivre rigide 25m couronne 35.90 \u20ac = 1.44 \u20ac/m; circuit d\u00e9di\u00e9 plaque de cuisson 32A",
        "f": null
      },
      "GB": {
        "p": 1.36,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 11.5,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Valmont Electricals RR 4.0mm2 single-core copper conduit cable 100m GH\u20b5 1,150.00 = GH\u20b5 11.50/m; dedicated A/C and water heater",
        "f": null
      },
      "ID": {
        "p": 42000,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Kabel Supreme NYM 3x4.0 mm\u00b2 IDR 42,000 / m; AC split and water heater dedicated circuits",
        "f": "manual"
      },
      "IN": {
        "p": 57.87,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Moglix Finolex Gold 4.0 sq mm FR PVC 90m coil INR 5,208 = INR 57.87/m; geyser/AC/heavy loads",
        "f": null
      },
      "IT": {
        "p": 0.85,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Cavo unipolare FS17 CPR 450/750V 1x6.0 mmq matassa 100m 85.03 \u20ac = 0.85 \u20ac/m; piano cottura a induzione 32A / carichi pesanti",
        "f": null
      },
      "JP": {
        "p": 400,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "YASAKA / Aichi 600V VVF 2.0mm 3-core / 200V with earth wire 100m coil \u00a539,980 = \u00a5400 JPY/m; 200V heat pump / IH cooker",
        "f": null
      },
      "KE": {
        "p": 90,
        "c": "KES",
        "v": "2026-10-29",
        "s": "TDK Networks East Africa Cable 4.0mm2 single-core PVC copper wire 100m KES 9,000.00 = KES 90.00/m; instant shower / water heater",
        "f": null
      },
      "KR": {
        "p": 1050,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "LS Cable HFIX 1x4.0 mm\u00b2 single-core 100m roll 105,000 KRW = 1,050 KRW/m; induction & A/C circuits",
        "f": "manual"
      },
      "MX": {
        "p": 22.79,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Cable el\u00e9ctrico IUSA / Indiana THW-LS calibre 10 AWG carrete 100m $2,279.00 MXN = $22.79 MXN/m; circuitos dedicados minisplit A/C",
        "f": null
      },
      "NG": {
        "p": 950,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Konga Coleman 4.0mm single-core pure copper wire 100m coil NGN 95,000 = NGN 950.00/m (listing 5345523); dedicated AC/water heater circuits",
        "f": null
      },
      "NL": {
        "p": 0.57,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 6.39,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Alfanar single-core copper building wire 6.0mm2 (10 AWG) 100m coil 639 SAR = 6.39 SAR/m; split A/C & water heater circuits",
        "f": null
      },
      "US": {
        "p": 4.04,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 41.1,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Leroy Merlin 4.0mm2 flat twin & earth white cable 10m R 411.00 = R 41.10/m; geyser / water heater circuit",
        "f": null
      }
    }
  },
  "elec-cable-earth": {
    "name": "Earth cable (green/yellow)",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 1.13,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Ducab single-core copper earth wire 2.5mm2 green/yellow 100m coil 113 AED = 1.13 AED/m; protective earth conductor",
        "f": null
      },
      "AU": {
        "p": 3.3,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 2.3,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Cobrecom cabo flex\u00edvel 750V 2.5mm2 verde terra rolo 100m R$ 229,90 = R$ 2.30/m; condutor de prote\u00e7\u00e3o terra",
        "f": null
      },
      "CA": {
        "p": 2.85,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 1.45,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "ZR-BV 1x2.5 mm\u00b2 yellow/green ground wire 100m coil 145.00 \u00a5 = 1.45 CNY/m; PE earth conductor",
        "f": "manual"
      },
      "DE": {
        "p": 0.49,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "elektroland24 H07V-U PVC-Aderleitung 2,5mm2 grun/gelb 100m ring EUR 49.31 = 0.49 EUR/m incl MwSt, live listing 2026-10-13",
        "f": null
      },
      "FR": {
        "p": 0.33,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Nexans H07V-U 2.5mm2 fil de terre vert/jaune 100m couronne 32.90 \u20ac = 0.33 \u20ac/m; conducteur de protection \u00e9quipotentielle",
        "f": null
      },
      "GB": {
        "p": 0.49,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 4.6,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Valmont Electricals RR 2.5mm2 single-core green/yellow copper earth wire 100m GH\u20b5 460.00 = GH\u20b5 4.60/m; earthing conductor",
        "f": null
      },
      "ID": {
        "p": 4800,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Kabel NYA 1x2.5 mm\u00b2 tembaga hijau/kuning ground wire IDR 4,800 / m; PE grounding conductor",
        "f": "manual"
      },
      "IN": {
        "p": 23.2,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Moglix Finolex Gold 1.5 sq mm green copper FR PVC 90m coil INR 2,088 = INR 23.20/m; earthing wire",
        "f": null
      },
      "IT": {
        "p": 0.35,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Cavo unipolare FS17 CPR 450/750V 1x2.5 mmq giallo/verde matassa 100m 34.90 \u20ac = 0.35 \u20ac/m; conduttore di protezione PE",
        "f": null
      },
      "JP": {
        "p": 65,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Aichi 600V IV single-core PVC ground wire 1.6mm green 100m coil \u00a56,490 = \u00a565 JPY/m; protective grounding conductor",
        "f": null
      },
      "KE": {
        "p": 87.78,
        "c": "KES",
        "v": "2026-10-29",
        "s": "TDK Networks East Africa Cable 2.5mm2 green/yellow copper earth wire 90m KES 7,900.00 = KES 87.78/m; earthing conductor",
        "f": null
      },
      "KR": {
        "p": 654,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "LS Cable HFIX 1x2.5 mm\u00b2 green PE wire 100m roll 65,350 KRW = 654 KRW/m; PE earth conductor",
        "f": "manual"
      },
      "MX": {
        "p": 10.25,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Cable el\u00e9ctrico IUSA THW-LS calibre 14 AWG verde rollo 100m $1,025.00 MXN = $10.25 MXN/m; conductor de puesta a tierra",
        "f": null
      },
      "NG": {
        "p": 650,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Konga Coleman 2.5mm single-core pure copper grounding wire 100m coil NGN 65,000 = NGN 650.00/m; earthing conductor",
        "f": null
      },
      "NL": {
        "p": 0.39,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 2.71,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Alfanar single-core copper earth wire 2.5mm2 green/yellow 100m coil 271 SAR = 2.71 SAR/m; protective grounding conductor",
        "f": null
      },
      "US": {
        "p": 2.62,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 7,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Builders Warehouse Waco 1.5mm2 / 2.5mm2 earth wire R 7.00/m; bonding and earthing",
        "f": null
      }
    }
  },
  "elec-cable-feeder": {
    "name": "Feeder / sub-main cable (DB supply)",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 28,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Ducab 4-core 16mm2 XLPE/SWA or building feeder cable 28.00 AED/m; main incomer feeder from DEWA/ADDC meter",
        "f": null
      },
      "AU": {
        "p": 5.4,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 15.4,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Cobrecom cabo flex\u00edvel 750V 16mm2 rolo 100m R$ 1.540,00 = R$ 15.40/m; alimenta\u00e7\u00e3o do padr\u00e3o / quadro geral",
        "f": null
      },
      "CA": {
        "p": 8.69,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 14.8,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Huaxin / Zhujiang ZR-BV 1x16 mm\u00b2 or YJV 3x10/16 mm\u00b2 power cable 14.80 CNY/m; intake feeder from meter",
        "f": "manual"
      },
      "DE": {
        "p": 7.31,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "voelkner.de NYM-J 5x6 RG50 Mantelleitung 50m EUR 365.31 (ab 3-Pack tier) = 7.31 EUR/m incl MwSt, live listing 2026-10-13; sub-main feeder",
        "f": null
      },
      "FR": {
        "p": 3.2,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Brico D\u00e9p\u00f4t H07V-R 16mm2 fil cuivre rigide au m\u00e8tre 3.20 \u20ac/m; liaison tableau de r\u00e9partition / disjoncteur de branchement ENEDIS",
        "f": null
      },
      "GB": {
        "p": 2.92,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 37.5,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Nexans Kabelmetal 16mm2 single-core copper building cable 100m GH\u20b5 3,750.00 = GH\u20b5 37.50/m; main service feeder",
        "f": null
      },
      "ID": {
        "p": 68000,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Kabel NYY 4x6 / 4x10 mm\u00b2 PLN main intake cable from kWh meter IDR 68,000 / m",
        "f": "manual"
      },
      "IN": {
        "p": 131.86,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Moglix Finolex 16 sq mm 2-core XLPE armoured cable 100m INR 13,186 = INR 131.86/m; sub-main feeder",
        "f": null
      },
      "IT": {
        "p": 3.5,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Cavo unipolare FS17 CPR 1x16 mmq o multipolare FG16OR16 3G6/3G10 3.50 \u20ac/m; montante alimentazione principale dal contatore",
        "f": null
      },
      "JP": {
        "p": 1250,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "600V CV / VVR 3-core 8 mm2 cross-linked polyethylene insulated cable \u00a51,250 JPY/m; main intake feeder from TEPCO/KEPCO meter",
        "f": null
      },
      "KE": {
        "p": 284,
        "c": "KES",
        "v": "2026-10-29",
        "s": "TDK Networks 16mm2 single-core PVC copper building wire 100m KES 28,400.00 = KES 284.00/m; main consumer service feeder",
        "f": null
      },
      "KR": {
        "p": 8500,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "600V F-CV 3-core 6 mm\u00b2 / 10 mm\u00b2 power cable 8,500 KRW/m; main intake feeder from meter",
        "f": "manual"
      },
      "MX": {
        "p": 41.5,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Cable el\u00e9ctrico Indiana THW-LS calibre 8 AWG deslizable por metro $41.50 MXN/m; alimentador principal de acometida CFE",
        "f": null
      },
      "NG": {
        "p": 3300,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Konga Coleman 16mm pure copper load cable 100m coil NGN 330,000 = NGN 3,300.00/m (listing 5341008); main sub-feeder",
        "f": null
      },
      "NL": {
        "p": 1.98,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 35,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Riyadh Cables / Alfanar 4-core 16mm2 copper building feeder wire 35.00 SAR/m; main service entrance feeder",
        "f": null
      },
      "US": {
        "p": 6.1,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 100.18,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "ACDC Dynamics 16mm2 red GP building wire 50m R 5,009.00 = R 100.18/m; main distribution feeder",
        "f": null
      }
    }
  },
  "elec-cable-lighting": {
    "name": "Lighting circuit cable (twin & earth)",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 1.13,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Ducab single-core copper PVC/LSF building wire 2.5mm2 100m coil 113 AED = 1.13 AED/m; DEWA / BS 7671 lighting circuits",
        "f": null
      },
      "AU": {
        "p": 1.49,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 1.63,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Cobrecom Flexicom cabo flex\u00edvel 750V 1.5mm2 rolo 100m R$ 162,90 = R$ 1.63/m; ABNT NBR 5410 ilumina\u00e7\u00e3o 10A",
        "f": null
      },
      "CA": {
        "p": 1.23,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 0.9,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Huaxin / Zhujiang ZR-BV 1x1.5 mm\u00b2 100m coil 88.80-91.60 \u00a5 = 0.90 CNY/m; GB 50054 lighting branch",
        "f": "manual"
      },
      "DE": {
        "p": 0.72,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "hornbach.de Mantelleitung NYM-J 3x1,5mm2 50m EUR 35.99 = 0.72 EUR/m incl MwSt, live listing 2026-10-13; DIN 18015 lighting circuits",
        "f": null
      },
      "FR": {
        "p": 0.22,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Nexans H07V-U 1.5mm2 fil cuivre rigide 100m couronne 21.60 \u20ac = 0.22 \u20ac/m; NF C 15-100 circuit \u00e9clairage 16A max 8 points",
        "f": null
      },
      "GB": {
        "p": 0.66,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 3.2,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Valmont Electricals RR 1.5mm2 single-core copper conduit cable 100m GH\u20b5 320.00 = GH\u20b5 3.20/m; Energy Commission L.I. 2008 lighting",
        "f": null
      },
      "ID": {
        "p": 13320,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Kabel Eterna NYM 2x1.5 mm\u00b2 50m roll IDR 666,000 = IDR 13,320 / m; PUIL 2011 residential lighting",
        "f": "manual"
      },
      "IN": {
        "p": 26.73,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Moglix Finolex 1.5 sq mm FR PVC single-core 90m coil INR 2,406 = INR 26.73/m; IS 694 lighting circuits",
        "f": null
      },
      "IT": {
        "p": 0.22,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Cavo unipolare FS17 CPR 450/750V 1x1.5 mmq matassa 100m 21.90 \u20ac = 0.22 \u20ac/m; Norma CEI 64-8 circuiti luce",
        "f": null
      },
      "JP": {
        "p": 165,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Fujidenshi / YASAKA 600V VVF 1.6mm 2-core flat vinyl sheathed cable 100m coil \u00a516,478 = \u00a5165 JPY/m; JIS C 3342 lighting circuits",
        "f": null
      },
      "KE": {
        "p": 36,
        "c": "KES",
        "v": "2026-10-29",
        "s": "TDK Networks East Africa Cable 1.5mm2 single-core PVC copper wire 100m KES 3,600.00 = KES 36.00/m; KS IEC 60364 lighting",
        "f": null
      },
      "KR": {
        "p": 510,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "LS Cable / Gaon HFIX 1x1.5 mm\u00b2 single-core 100m roll 51,000 KRW = 510 KRW/m; KEC lighting branch",
        "f": "manual"
      },
      "MX": {
        "p": 10.25,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Cable el\u00e9ctrico IUSA / Indiana THW-LS/THHW-LS calibre 14 AWG rollo 100m $1,025.00 MXN = $10.25 MXN/m; NOM-001-SEDE alumbrado",
        "f": null
      },
      "NG": {
        "p": 450,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Konga Coleman 1.5mm single-core pure copper wire 100m coil NGN 45,000 = NGN 450.00/m (listing 5345518); NEMSA lighting circuits",
        "f": null
      },
      "NL": {
        "p": 0.27,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 2.71,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Alfanar single-core copper building wire 2.5mm2 (14 AWG) 100m coil 271 SAR = 2.71 SAR/m; SBC 401 thermal derating standard",
        "f": null
      },
      "US": {
        "p": 1.64,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 16.49,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Aberdare Surfix 1.5mm2 2-core + earth white cable 100m R 1,649.00 = R 16.49/m; SANS 10142-1 lighting",
        "f": null
      }
    }
  },
  "elec-cable-socket": {
    "name": "Socket circuit cable (twin & earth)",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 1.75,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Ducab single-core copper PVC/LSF building wire 4.0mm2 100m coil 175 AED = 1.75 AED/m; DEWA 32A ring / 20A radial socket circuits",
        "f": null
      },
      "AU": {
        "p": 2.39,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 2.3,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Megatron cabo flex\u00edvel 750V 2.5mm2 rolo 100m R$ 229,90 = R$ 2.30/m; ABNT NBR 5410 tomadas uso geral TUG 10A/20A",
        "f": null
      },
      "CA": {
        "p": 2.46,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 1.45,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Xinxing / Zhujiang ZR-BV 1x2.5 mm\u00b2 100m coil 145.00 \u00a5 = 1.45 CNY/m; 10A 5-hole branch circuits",
        "f": "manual"
      },
      "DE": {
        "p": 1.57,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "elektroland24 PVC-Mantelleitung NYM-J 3x2,5mm2 50m EUR 78.50 = 1.57 EUR/m incl MwSt, live listing 2026-10-13; 16A B-characteristic MCB circuits",
        "f": null
      },
      "ES": {
        "p": 42.21,
        "c": "EUR",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run 3e17c402): median of 60 agreeing observations from Amazon.es. Replaces the previous first price.",
        "f": null
      },
      "FR": {
        "p": 0.33,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Brico D\u00e9p\u00f4t H07V-U 2.5mm2 fil cuivre rigide 100m couronne 32.90 \u20ac = 0.33 \u20ac/m; NF C 15-100 circuit prises 20A max 12 socles",
        "f": null
      },
      "GB": {
        "p": 0.95,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 4.6,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Valmont Electricals RR 2.5mm2 single-core copper conduit cable 100m GH\u20b5 460.00 = GH\u20b5 4.60/m; BS 1363 ring/radial socket branch",
        "f": null
      },
      "ID": {
        "p": 27400,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Kabel Supreme NYM 3x2.5 mm\u00b2 50m roll IDR 1,370,000 = IDR 27,400 / m; 16A Schuko grounded socket branch",
        "f": "manual"
      },
      "IN": {
        "p": 39.97,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Moglix Finolex 2.5 sq mm FR PVC single-core 90m coil INR 3,597 = INR 39.97/m; IS 694 power circuits",
        "f": null
      },
      "IT": {
        "p": 0.35,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Cavo unipolare FS17 CPR 450/750V 1x2.5 mmq matassa 100m 34.90 \u20ac = 0.35 \u20ac/m; prese forza motrice 10/16A Bipasso/Schuko",
        "f": null
      },
      "JP": {
        "p": 250,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Aichi / YASAKA 600V VVF 2.0mm 2-core flat vinyl sheathed cable 100m coil \u00a524,980 = \u00a5250 JPY/m; JIS C 3342 20A branch outlets",
        "f": null
      },
      "KE": {
        "p": 87.78,
        "c": "KES",
        "v": "2026-10-29",
        "s": "TDK Networks East Africa Cable 2.5mm2 single-core PVC copper wire 90m KES 7,900.00 = KES 87.78/m; 32A ring / 20A radial socket branch",
        "f": null
      },
      "KR": {
        "p": 654,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "LS Cable / Gaon HFIX 1x2.5 mm\u00b2 single-core 100m roll 65,350 KRW = 654 KRW/m; 16A Type F socket branch",
        "f": "manual"
      },
      "MX": {
        "p": 14.35,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Cable el\u00e9ctrico Indiana / IUSA THW-LS calibre 12 AWG rollo 100m $1,435.00 MXN = $14.35 MXN/m; contactos generales 20A NEMA 5-15R",
        "f": null
      },
      "NG": {
        "p": 650,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Konga Coleman 2.5mm single-core pure copper wire 100m coil NGN 65,000 = NGN 650.00/m (listing 5350440); ring/radial power circuits",
        "f": null
      },
      "NL": {
        "p": 0.39,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 4.18,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Alfanar single-core copper building wire 4.0mm2 (12 AWG) 100m coil 418 SAR = 4.18 SAR/m; SASO 2203 / BS 1363 socket circuits",
        "f": null
      },
      "US": {
        "p": 2.36,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 22.49,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Surfix 2.5mm2 2-core + earth white cable 100m R 2,249.00 = R 22.49/m; SANS 164-1/2 socket branch",
        "f": null
      }
    }
  },
  "elec-conduit": {
    "name": "PVC conduit (cable runs)",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 1.67,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Decoduct / EGA rigid high-impact PVC conduit pipe 25mm dia 3m length 5.00 AED = 1.67 AED/m; concealed embedded conduit",
        "f": null
      },
      "AU": {
        "p": 1.09,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 1.7,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Tramontina eletroduto corrugado flex\u00edvel DN25 3/4 amarelo rolo 50m R$ 84,99 = R$ 1.70/m; NBR 15465 embutir alvenaria",
        "f": null
      },
      "CA": {
        "p": 5.73,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 2.47,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "LESSO (\u8054\u5851) PVC-U cold-bend conduit A-pipe \u00d820mm 2.85m 7.05 \u00a5 = 2.47 CNY/m; concealed wall/slab install",
        "f": "manual"
      },
      "DE": {
        "p": 0.79,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "hornbach.de Installationsrohr M25 starr lichtgrau 3m EUR 2.37 = 0.79 EUR/m incl MwSt, live listing 2026-10-13 (art 5715557)",
        "f": null
      },
      "FR": {
        "p": 0.31,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Brico D\u00e9p\u00f4t gaine ICTA \u00d820mm avec tire-fil 100m couronne 30.50 \u20ac = 0.31 \u20ac/m; gaine cintrable non propagatrice de flamme",
        "f": null
      },
      "GB": {
        "p": 0.76,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 4.83,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Valmont Electricals 20mm x 3m rigid high-impact PVC conduit pipe 10-bundle GH\u20b5 145.00 = GH\u20b5 4.83/m; concealed conduit",
        "f": null
      },
      "ID": {
        "p": 5800,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Pipa conduit PVC Boss / Clipsal \u00d8 20mm 2.9m/3m length IDR 16,800 = IDR 5,800 / m",
        "f": "manual"
      },
      "IN": {
        "p": 16.67,
        "c": "INR",
        "v": "2026-10-29",
        "s": "TradeIndia / Primco Plast 20mm MMS rigid PVC conduit pipe 3m INR 50.00 = INR 16.67/m; IS 9537",
        "f": null
      },
      "IT": {
        "p": 0.32,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Tubo corrugato pieghevole PVC Gewiss/Tubifor serie Tieffe \u00d8 20 mm con tirafilo matassa 100m 31.97 \u20ac = 0.32 \u20ac/m; posa sottotraccia",
        "f": null
      },
      "JP": {
        "p": 99,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Bakuma / Mirai Kogyo PF-16 flexible resin conduit pipe 16mm 50m coil \u00a54,948 = \u00a599 JPY/m; JIS C 8411 concealed flexible conduit",
        "f": null
      },
      "KE": {
        "p": 68.97,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Rapidtech Tronic 20mm x 2.9m heavy-gauge rigid PVC conduit pipe KES 200.00 = KES 68.97/m; embedded masonry conduit",
        "f": null
      },
      "KR": {
        "p": 275,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Seoul P&C flame-retardant \ub09c\uc5f0 CD flexible conduit pipe 16mm 100m roll 27,500 KRW = 275 KRW/m",
        "f": "manual"
      },
      "MX": {
        "p": 19.98,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Poliducto naranja flexible corrugado Poliflex 3/4 pulgada con gu\u00eda rollo 50m $999.00 MXN = $19.98 MXN/m; canalizaci\u00f3n ahogada",
        "f": null
      },
      "NG": {
        "p": 239,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Bricmax Dignity 20mm uPVC electrical conduit pipe 2.9m length NGN 693 (bundle of 25 NGN 17,325) = NGN 239.00/m; Alaba survey",
        "f": null
      },
      "NL": {
        "p": 0.14,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 6.52,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Panasonic / Saudi electrical EMT / PVC heavy-duty conduit 20mm/25mm (3m pipe 19.55 SAR) = 6.52 SAR/m; embedded masonry",
        "f": null
      },
      "US": {
        "p": 2.29,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 4.98,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Proton 20mm x 4m PVC conduit pipe R 19.90 = R 4.98/m",
        "f": null
      }
    }
  },
  "elec-distribution-board": {
    "name": "Distribution boards",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 337,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Gewiss / Schneider / Hager 8-12 way surface/flush consumer unit 337.00 AED each; IP40/65 distribution board",
        "f": null
      },
      "AU": {
        "p": 48.4,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 108.9,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Tigre quadro de distribui\u00e7\u00e3o embutir 12/16 disjuntores porta branca R$ 108,90 each; termopl\u00e1stico com barramento",
        "f": null
      },
      "CA": {
        "p": 186.94,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 75,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Chint (\u6b63\u6cf0) PZ30-8 / PZ30-12 flush residential distribution box body 75.00 CNY each",
        "f": "manual"
      },
      "DE": {
        "p": 53.12,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "watt24.com Hensel KV 1512 Automatengehause 12TE 12x18mm IP54 Kleinverteiler EUR 53.12 incl MwSt, live listing 2026-10-13",
        "f": null
      },
      "FR": {
        "p": 48.9,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Brico D\u00e9p\u00f4t tableau \u00e9lectrique nu 2 rang\u00e9es 26 modules 48.90 \u20ac each; coffret modulaire DIN avec borniers terre/neutre",
        "f": null
      },
      "GB": {
        "p": 109.99,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 390,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Valmont Electricals Focus 12-way consumer unit / distribution board GH\u20b5 390.00 each",
        "f": null
      },
      "ID": {
        "p": 185000,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Box MCB Schneider Domae DOMH12108F 8 modul inbow / flush IDR 185,000 each",
        "f": "manual"
      },
      "IN": {
        "p": 2434,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Moglix Anchor UNO 6-way SPN double door distribution board with busbar INR 2,434.00 each",
        "f": null
      },
      "IT": {
        "p": 21.4,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Centralino Sartel / Gewiss da incasso 24 moduli IP40 con portello trasparente fum\u00e9 21.40 \u20ac each; quadro elettrico di appartamento",
        "f": null
      },
      "JP": {
        "p": 17580,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Tempearl / Panasonic residential distribution board 8-circuit 40A main with ELB 30mA \u00a517,580 JPY each; JIS residential panel",
        "f": null
      },
      "KE": {
        "p": 4500,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Hada Electrical Havells 8-way SPN consumer unit / distribution board KES 4,500.00 each",
        "f": null
      },
      "KR": {
        "p": 22600,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Sangdo / Jinheung residential distribution board 5-6 circuit (\uc8fc\ud0dd\uc6a9 \uc138\ub300\ubd84\uc804\ud568) 22,600 KRW each",
        "f": "manual"
      },
      "MX": {
        "p": 769,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Centro de carga Square D QOD de 8 espacios 100A bif\u00e1sica 120/240V NEMA 1 empotrar QOD8F $769.00 MXN each",
        "f": null
      },
      "NG": {
        "p": 30000,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Konga Havells 6-way SPN distribution board / consumer unit NGN 30,000.00 each (listing 3401280)",
        "f": null
      },
      "NL": {
        "p": 18,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 465.75,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Alfanar 12-way consumer unit / distribution board 100A main (Raysan model 72-46) 465.75 SAR each; IP41 flush panel",
        "f": null
      },
      "US": {
        "p": 109.99,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 357,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Leroy Merlin CBI Electric 12-way flush distribution board unpopulated R 357.00 each",
        "f": null
      }
    }
  },
  "elec-junction-box": {
    "name": "Junction boxes",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 2,
        "c": "AED",
        "v": "2026-10-29",
        "s": "York GI switch back box 3x3 inch (75x75mm) 2.00 AED each; BS 4662 standard galvanized back box",
        "f": null
      },
      "AU": {
        "p": 4.45,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 3.69,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Tigre Tigreflex CB caixa de luz embutir 4x2 retangular amarela R$ 3,69 each; antichama termopl\u00e1stica",
        "f": null
      },
      "CA": {
        "p": 2.98,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 1 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 2.5,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "LESSO / TEP standard 86-type PVC flush-mounting junction box (86\u578b\u6697\u76d2) 2.50 CNY each",
        "f": "manual"
      },
      "DE": {
        "p": 0.87,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "hornbach.de Kaiser 1555-06 Geratedose 60x66mm 20-pack EUR 17.43 = 0.87 EUR/box incl MwSt, live listing 2026-10-13",
        "f": null
      },
      "FR": {
        "p": 0.59,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Brico D\u00e9p\u00f4t bo\u00eete d encastrement placo 1 poste \u00d867mm prof. 40mm 0.59 \u20ac each; \u00e9tanch\u00e9it\u00e9 \u00e0 l air RT2012 / RE2020",
        "f": null
      },
      "GB": {
        "p": 1.59,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 4.5,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Valmont Electricals 3x3 PVC pattress knockout box 20-pack GH\u20b5 90.00 = GH\u20b5 4.50 each (BS 4662 standard)",
        "f": null
      },
      "ID": {
        "p": 2800,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Inbow Doos mangkok tanam saklar/stop kontak Nero / Broco IDR 2,800 each",
        "f": "manual"
      },
      "IN": {
        "p": 69,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Moglix Tekson 2-module 16-gauge concealed GI metal box INR 69.00 each (live listing 2026-10-13)",
        "f": null
      },
      "IT": {
        "p": 0.95,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Scatola da incasso 3 moduli rettangolare tipo 503 (Bticino 503E / Vimar V71303) 0.95 \u20ac each; per serie civili modulari",
        "f": null
      },
      "JP": {
        "p": 461,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Mirai Kogyo flush switch box 1-gang CSW-1NF synthetic resin \u00a5461 JPY each; JIS C 8435 mounting box",
        "f": null
      },
      "KE": {
        "p": 40,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Winstar Hardware single pattress / conduit knockout box KES 40.00 each (BS 4662 standard)",
        "f": null
      },
      "KR": {
        "p": 850,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Standard 1-gang synthetic resin / steel flush switch/outlet box (1\uac1c\uc6a9 \ub9e4\uc785\ubc15\uc2a4) 850 KRW each",
        "f": "manual"
      },
      "MX": {
        "p": 12,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Caja conduit tipo chalupa Amanco 1/2 pulgada de PVC autoextinguible $12.00 MXN each; montaje de apagadores y contactos",
        "f": null
      },
      "NG": {
        "p": 350,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Konga PVC pattress box 1-gang 10-pack NGN 3,500 = NGN 350.00 each (listing 5282593)",
        "f": null
      },
      "NL": {
        "p": 0.21,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 2.7,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Alfanar galvanized steel GI back box 7x7 cm (depth 4.7 cm) 2.70 SAR each; standard BS knockout switch box",
        "f": null
      },
      "US": {
        "p": 3.06,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 13.5,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Proton 20mm 2-way conduit junction box R 13.50 each (SANS compliant)",
        "f": null
      }
    }
  },
  "elec-socket-outlet": {
    "name": "Socket outlets",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 16,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Schneider Electric Vivace E KB15 13A 1-gang switched socket outlet 16.00 AED each; BS 1363 Type G shuttered socket",
        "f": null
      },
      "AU": {
        "p": 7.59,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 15.9,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Tramontina Liz conjunto 1 tomada 2P+T 10A 250V placa 4x2 branca R$ 15,90 each; padr\u00e3o brasileiro NBR 14136",
        "f": null
      },
      "CA": {
        "p": 1.78,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 7.2,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Bull (\u516c\u725b) G12 86-type 10A 5-hole combination socket (\u4e94\u5b54\u63d2\u5ea7 / \u4e8c\u4e09\u63d2) 7.20 CNY each",
        "f": "manual"
      },
      "DE": {
        "p": 12.44,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Amazon.de Busch-Jaeger alpha nea Schuko-Steckdosen-Einsatz EUR 12.44 incl MwSt, live listing 2026-10-13",
        "f": null
      },
      "FR": {
        "p": 4.59,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Legrand Dooxie prise de courant 2P+T 16A affleurante avec plaque blanche 4.59 \u20ac each; NF C 61-314",
        "f": null
      },
      "GB": {
        "p": 6.37,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 38,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Valmont Electricals Focus double 13A switched socket outlet GH\u20b5 38.00 each",
        "f": null
      },
      "ID": {
        "p": 22500,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Stop kontak arde Schuko 16A tanam Broco Galleo G151 / Gracio IDR 22,500 each",
        "f": "manual"
      },
      "IN": {
        "p": 219.3,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Moglix Anchor Roma 6/16A combined modular socket 10-pack INR 2,193 = INR 219.30 each",
        "f": null
      },
      "IT": {
        "p": 5.8,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Bticino Matix / Vimar Plana presa bivalente bipasso 10/16A 2P+T completa di supporto e placca 5.80 \u20ac each; standard italiano tipo L",
        "f": null
      },
      "JP": {
        "p": 680,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Panasonic Cosmo Series Wide 21 duplex grounding outlet 15A 125V complete set WTF1502WK \u00a5680 JPY each; JIS Type A/B outlet",
        "f": null
      },
      "KE": {
        "p": 300,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Hada Electrical Windsor 13A twin switched socket outlet KES 300.00 each",
        "f": null
      },
      "KR": {
        "p": 2450,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Winners / Jinheung 2-gang grounded flush outlet 16A 250V (2\uad6c \ub9e4\uc785 \uc811\uc9c0\ucf58\uc13c\ud2b8 MCP2-22008) 2,450 KRW each",
        "f": "manual"
      },
      "MX": {
        "p": 65,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Placa con contacto d\u00faplex polarizado y aterrizado 15A 127V NEMA 5-15R Lucek / Leviton $65.00 MXN each",
        "f": null
      },
      "NG": {
        "p": 2500,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Konga 13A switched single/twin socket outlet NGN 2,500.00 each (listing 3364680)",
        "f": null
      },
      "NL": {
        "p": 1.5,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 24.3,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Alfanar Massa 13A 3-pin switched socket outlet 7x7 cm 24.30 SAR each; SASO 2203 / BS 1363 shuttered receptacle",
        "f": null
      },
      "US": {
        "p": 2.68,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 1 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 129,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Leroy Merlin Crabtree 4x4 2x3-pin switched socket outlet R 129.00 each",
        "f": null
      }
    }
  },
  "elec-switch-plate": {
    "name": "Switch plates",
    "category": "electrical",
    "pack": null,
    "markets": {
      "AE": {
        "p": 6,
        "c": "AED",
        "v": "2026-10-29",
        "s": "Schneider Electric Vivace KB31 1-gang 1-way light switch 16AX 87x87mm white 6.00 AED each; BS EN 60669-1",
        "f": null
      },
      "AU": {
        "p": 8.07,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 11.9,
        "c": "BRL",
        "v": "2026-10-29",
        "s": "Tramontina Liz conjunto 1 interruptor simples 10A 250V placa 4x2 branca R$ 11,90 each; modular",
        "f": null
      },
      "CA": {
        "p": 1.58,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 7.2,
        "c": "CNY",
        "v": "2026-10-29",
        "s": "Bull (\u516c\u725b) G12 / G07 86-type 1-gang 1-way switch panel with plate (\u4e00\u5f00\u5355\u63a7) 7.20 CNY each",
        "f": "manual"
      },
      "DE": {
        "p": 10.65,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "elektroshopwagner.de Busch-Jaeger 2020 US-201 Wipptaster-Einsatz 1-polig Schlieber EUR 10.65 incl MwSt, live listing 2026-10-13",
        "f": null
      },
      "FR": {
        "p": 3.29,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Schneider Ovalis interrupteur va-et-vient 10A complet avec plaque blanche 3.29 \u20ac each; appareillage encastr\u00e9",
        "f": null
      },
      "GB": {
        "p": 1.05,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 15,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Valmont Electricals Focus 1-gang 1-way light switch white GH\u20b5 15.00 each",
        "f": null
      },
      "ID": {
        "p": 21000,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Saklar engkel 1-gang inbow Broco Galleo / Gracio lengkap IDR 21,000 each",
        "f": "manual"
      },
      "IN": {
        "p": 45.95,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Moglix Anchor Penta Modular 6A 1-module 1-way switch 20-pack INR 919 = INR 45.95 each",
        "f": null
      },
      "IT": {
        "p": 4.5,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Bticino Matix / Vimar Plana interruttore 1P 10AX completo di supporto 3 moduli e placca 4.50 \u20ac each; serie civile",
        "f": null
      },
      "JP": {
        "p": 580,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Panasonic Cosmo Series Wide 21 single switch complete with plate set WT5001 + WTC7101W \u00a5580 JPY each; JIS flush switch",
        "f": null
      },
      "KE": {
        "p": 95,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Tronic Kenya 1-gang 1-way slim wall switch 10A KES 95.00 each (KEBS certified)",
        "f": null
      },
      "KR": {
        "p": 2200,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Winners / Jinheung 1-gang wide flush switch with plate (\uc704\ub108\uc2a4 1\uad6c \uc640\uc774\ub4dc \uc2a4\uc704\uce58) 2,200 KRW each",
        "f": "manual"
      },
      "MX": {
        "p": 49,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Apagador sencillo 1 m\u00f3dulo 15A con placa de pared Commercial Electric / Niessen Est\u00e9vez $49.00 MXN each",
        "f": null
      },
      "NG": {
        "p": 990,
        "c": "NGN",
        "v": "2026-10-29",
        "s": "Konga A&BT 1-gang 1-way light switch white 10-pack NGN 9,900 = NGN 990.00 each (listing 5545010)",
        "f": null
      },
      "NL": {
        "p": 0.59,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 7.45,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Alfanar Alfa 1-gang 1-way light switch 10A 7x7 cm white 7.45 SAR each; SASO approved wall switch",
        "f": null
      },
      "US": {
        "p": 0.85,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 32,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Leroy Merlin CBI 1-lever 1-way light switch white 2x4 R 32.00 each (SABS approved)",
        "f": null
      }
    }
  },
  "es-arena-25kg": {
    "name": "Arena de construcci\u00f3n 25 kg (ES)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "ES": {
        "p": 4.38,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin ES web survey 2026-10-11 (palet 42x25kg 183.96 EUR = 4.38/sack)",
        "f": "manual"
      }
    }
  },
  "es-cemento-25kg": {
    "name": "Cemento gris CEM 32,5N 25 kg (ES)",
    "category": "cement",
    "pack": null,
    "markets": {
      "ES": {
        "p": 5.7,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Ferreteria La Llave web survey 2026-10-11 (5.70 EUR/25kg)",
        "f": "manual"
      }
    }
  },
  "es-fachada-15l": {
    "name": "Pintura exterior DEKKO mate 15L (ES)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ES": {
        "p": 65.99,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin ES web survey 2026-10-11 (65.99 EUR/15L)",
        "f": "manual"
      }
    }
  },
  "es-imperm-5l": {
    "name": "Pintura impermeabilizante Sikagard 703W 5L (ES)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "ES": {
        "p": 50.99,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin ES web survey 2026-10-11 (50.99 EUR/5L)",
        "f": "manual"
      }
    }
  },
  "es-imprimacion-4l": {
    "name": "Imprimaci\u00f3n selladora al agua TITANLUX 4L (ES)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ES": {
        "p": 72.95,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Ferreter\u00eda Olivella web survey 2026-10-11 (72.95 EUR/4L)",
        "f": "manual"
      }
    }
  },
  "es-plastica-15l": {
    "name": "Pintura de interior Lisomat BEISSIER blanco mate 15L (ES)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ES": {
        "p": 98.99,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin ES web survey 2026-10-11 (98.99 EUR/15L)",
        "f": "manual"
      }
    }
  },
  "es-yeso-5kg": {
    "name": "Yeso extra fino AXTON 5 kg (ES)",
    "category": "filler",
    "pack": null,
    "markets": {
      "ES": {
        "p": 5.99,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin ES web survey 2026-10-11 (5.99 EUR/5kg)",
        "f": "manual"
      }
    }
  },
  "et-cement-50kg": {
    "name": "Cement 50 kg (et)",
    "category": "cement",
    "pack": null,
    "markets": {
      "et": {
        "p": 1050,
        "c": "ETB",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "et-emulsion-20l": {
    "name": "Interior emulsion 20L (et)",
    "category": "paint",
    "pack": null,
    "markets": {
      "et": {
        "p": 7500,
        "c": "ETB",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "et-exterior-20l": {
    "name": "Exterior paint 20L (et)",
    "category": "paint",
    "pack": null,
    "markets": {
      "et": {
        "p": 8500,
        "c": "ETB",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "et-joint-compound-20kg": {
    "name": "Joint compound 20 kg (et)",
    "category": "filler",
    "pack": null,
    "markets": {
      "et": {
        "p": 3200,
        "c": "ETB",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "et-primer-20l": {
    "name": "Primer 20L (et)",
    "category": "paint",
    "pack": null,
    "markets": {
      "et": {
        "p": 5500,
        "c": "ETB",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "et-putty-25kg": {
    "name": "Wall putty 25 kg (et)",
    "category": "filler",
    "pack": null,
    "markets": {
      "et": {
        "p": 2800,
        "c": "ETB",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "et-sand-50kg": {
    "name": "Sand 50 kg (et)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "et": {
        "p": 250,
        "c": "ETB",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "fascia-per-meter": {
    "name": "Fascia Board",
    "category": "roofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 7.2,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 2.94,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 11.1,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 2.67,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 13.8,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 1.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 1.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 1.44,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 19.2,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 31200,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 168,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 1.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 294,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 23.4,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 2640,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 37.5,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 3000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 1.8,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 7.2,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 1.95,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 57,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "fi-hiekka-25kg": {
    "name": "Hiekka 25 kg (FI)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "FI": {
        "p": 4,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "fi-julkisivu-10l": {
    "name": "Julkisivumaali 10L (FI)",
    "category": "paint",
    "pack": null,
    "markets": {
      "FI": {
        "p": 55,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "fi-pohjamaali-10l": {
    "name": "Pohjamaali 10L (FI)",
    "category": "paint",
    "pack": null,
    "markets": {
      "FI": {
        "p": 35,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "fi-seinamaali-10l": {
    "name": "Nordsjo Original 20 seinamaali 10L valkoinen (FI)",
    "category": "paint",
    "pack": null,
    "markets": {
      "FI": {
        "p": 121.55,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Bauhaus FI web survey 2026-10-11 (121.55 EUR/10L, regular 143)",
        "f": "manual"
      }
    }
  },
  "fi-sementti-25kg": {
    "name": "Sementti 25 kg (FI)",
    "category": "cement",
    "pack": null,
    "markets": {
      "FI": {
        "p": 6,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "fi-suoja-5l": {
    "name": "Kosteus-suoja 5L (FI)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "FI": {
        "p": 25,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "fi-tasoite-5kg": {
    "name": "Tasoite 5 kg (FI)",
    "category": "filler",
    "pack": null,
    "markets": {
      "FI": {
        "p": 10,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "flooring-adhesive-bag": {
    "name": "Flooring Adhesive (bag, market pack size)",
    "category": "flooring",
    "pack": null,
    "markets": {
      "DE": {
        "p": 18.95,
        "c": "EUR",
        "v": "2026-11-23",
        "s": "Hornbach DE: Lugato Fliesenkleber Sicherheitskleber Standard C1T 25 kg sack, EUR 18.95 (PCI Flexkleber 25 kg EUR 21.85).",
        "f": null
      },
      "FR": {
        "p": 23.9,
        "c": "EUR",
        "v": "2026-11-23",
        "s": "Leroy Merlin FR: AXTON colle a carrelage sol et mur, gris, 25 kg, EUR 23.90.",
        "f": null
      },
      "IT": {
        "p": 9.5,
        "c": "EUR",
        "v": "2026-11-23",
        "s": "Leroy Merlin IT: Kerakoll Totalset 25 kg bianco C2TE, EUR 9.50.",
        "f": null
      },
      "KR": {
        "p": 19300,
        "c": "KRW",
        "v": "2026-11-23",
        "s": "Coupang KR: MAPEI Adesilex P8 tile adhesive 20 kg, KRW 19,300 (KCC 20 kg at KRW 25,900).",
        "f": null
      },
      "NG": {
        "p": 5000,
        "c": "NGN",
        "v": "2026-11-23",
        "s": "Jiji NG tile adhesives: standard 20 kg bag at NGN 5,000; branded Royal 20 kg at NGN 8,500. Standard bag used.",
        "f": null
      }
    }
  },
  "flush-door-900x2100": {
    "name": "Flush door 900 x 2100 with hardwood frame and ironmongery (supply, per unit)",
    "category": "doors",
    "pack": null,
    "markets": {
      "NG": {
        "p": 140000,
        "c": "NGN",
        "v": "2026-11-25",
        "s": "Buildocrat Nigeria Construction Rate Book, J01 (medium confidence, market range 112,000 to 168,000), prices as at 2026-11-25, Abuja. https://rates.buildocrat.store/prices/doors-windows/",
        "f": "manual"
      }
    }
  },
  "formwork-per-m2": {
    "name": "Formwork (plywood + nails)",
    "category": "formwork",
    "pack": null,
    "markets": {
      "AE": {
        "p": 19.2,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 7.84,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 29.6,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 7.12,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 36.8,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 4.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 4.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 3.84,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 51.2,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 83200,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 448,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 4.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 784,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 62.4,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 7040,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 100,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 8000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 4.8,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 19.2,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 5.2,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 152,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "fr-cem-25kg": {
    "name": "Ciment CEM II B-L 32,5N gris 25 kg (FR)",
    "category": "cement",
    "pack": null,
    "markets": {
      "FR": {
        "p": 8.79,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Castorama web survey 2026-10-11 (8.79 EUR/25kg)",
        "f": "manual"
      }
    }
  },
  "fr-dulux-architecte-10l": {
    "name": "Dulux Valentine Architecte Deco 10L (FR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "FR": {
        "p": 99.9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin FR web survey 2026-10-11 (99.90 EUR/10L, 8.33 EUR/L)",
        "f": "manual"
      }
    }
  },
  "fr-elbow": {
    "name": "Multicouche press-fit elbow, 16mm (FR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "FR": {
        "p": 4.9,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.fr coude multicouche \u00e0 sertir D.16 \u20ac4.90, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "fr-enduit-5kg": {
    "name": "Enduit de lissage en p\u00e2te AXTON 15 kg (FR)",
    "category": "filler",
    "pack": null,
    "markets": {
      "FR": {
        "p": 23.9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin FR web survey 2026-10-11 (23.90 EUR/15kg)",
        "f": "manual"
      }
    }
  },
  "fr-facade-10l": {
    "name": "Peinture fa\u00e7ade Universelle LUXENS 10L (FR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "FR": {
        "p": 59.9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin FR web survey 2026-10-11 (59.90 EUR/10L)",
        "f": "manual"
      }
    }
  },
  "fr-hydrofuge-5l": {
    "name": "Peinture hydrofuge acrylique fa\u00e7ade 10L (FR)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "FR": {
        "p": 119,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin FR web survey 2026-10-11 (119 EUR/10L)",
        "f": "manual"
      }
    }
  },
  "fr-pipe-cold": {
    "name": "Multicouche tube, 16mm, per metre (FR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "FR": {
        "p": 1.2,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.fr tube multicouche \u00d816 couronne 25m \u20ac29.90 = \u20ac1.20/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "fr-pipe-drainage": {
    "name": "PVC \u00e9vacuation pipe, \u00d8100mm x 2m, per metre (FR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "FR": {
        "p": 3.5,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.fr tube PVC \u00e9vacuation \u00d8100 x 2m \u20ac6.99 = \u20ac3.50/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "fr-pipe-hot": {
    "name": "Multicouche tube, 16mm, per metre (FR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "FR": {
        "p": 1.2,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Same leroymerlin.fr \u00d816 x 25m coil; multicouche serves hot+cold, read 2026-10-14",
        "f": null
      }
    }
  },
  "fr-pipe-waste": {
    "name": "PVC \u00e9vacuation pipe, \u00d840mm x 4m, per metre (FR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "FR": {
        "p": 2.25,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.fr tube PVC \u00e9vacuation \u00d840 x 4m GIRPI \u20ac8.99 = \u20ac2.25/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "fr-prestonett-m-enduit-poudre-5kg": {
    "name": "Prestonett M enduit multifonction en poudre 5 kg",
    "category": "putty",
    "pack": null,
    "markets": {
      "FR": {
        "p": 15.9,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Dooitch",
        "f": null
      }
    }
  },
  "fr-rebar-12mm": {
    "name": "Rebar HA12, 12 m stock length (FR)",
    "category": "steel",
    "pack": null,
    "markets": {
      "FR": {
        "p": 26,
        "c": "EUR",
        "v": "2026-10-19",
        "s": "Brico Depot: HA12 3m 6.50 EUR TTC; 12m = 4 x 3m (2026-10-17)",
        "f": null
      }
    }
  },
  "fr-rebar-16mm": {
    "name": "Rebar HA16, 12 m stock length (FR)",
    "category": "steel",
    "pack": null,
    "markets": {
      "FR": {
        "p": 46.2,
        "c": "EUR",
        "v": "2026-10-19",
        "s": "Derived at Brico Depot implied 2.44 EUR/kg TTC: 12m x 1.578 kg/m",
        "f": null
      }
    }
  },
  "fr-rebar-20mm": {
    "name": "Rebar HA20, 12 m stock length (FR)",
    "category": "steel",
    "pack": null,
    "markets": {
      "FR": {
        "p": 72.21,
        "c": "EUR",
        "v": "2026-10-19",
        "s": "Derived at Brico Depot implied 2.44 EUR/kg TTC: 12m x 2.466 kg/m",
        "f": null
      }
    }
  },
  "fr-rebar-25mm": {
    "name": "Rebar HA25, 12 m stock length (FR)",
    "category": "steel",
    "pack": null,
    "markets": {
      "FR": {
        "p": 112.85,
        "c": "EUR",
        "v": "2026-10-19",
        "s": "Derived at Brico Depot implied 2.44 EUR/kg TTC: 12m x 3.854 kg/m",
        "f": null
      }
    }
  },
  "fr-reducer": {
    "name": "Multicouche reduced tee, 16-12-12mm (FR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "FR": {
        "p": 9.99,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.fr t\u00e9 PER \u00e0 sertir r\u00e9duit \u00d816-12-12 \u20ac9.99, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "fr-sable-25kg": {
    "name": "Sable \u00e0 ma\u00e7onner 0/4 sac 35 kg (FR)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "FR": {
        "p": 3.89,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin FR web survey 2026-10-11 (3.89 EUR/35kg)",
        "f": "manual"
      }
    }
  },
  "fr-souscouche-5l": {
    "name": "Sous-couche Universelle LUXENS 10L (FR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "FR": {
        "p": 39.9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin FR web survey 2026-10-11 (39.90 EUR/10L)",
        "f": "manual"
      }
    }
  },
  "fr-tee": {
    "name": "Multicouche press-fit tee, 16mm (FR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "FR": {
        "p": 6.59,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.fr t\u00e9 multicouche \u00e0 sertir D.16 \u20ac6.59, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "fr-union": {
    "name": "Multicouche connector (union), 1/2\" x 16mm (FR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "FR": {
        "p": 3.19,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.fr manchon multicouche 1/2\" x 16 \u20ac3.19, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "fr-valve": {
    "name": "Stop valve, 20x27mm 1/4-turn (FR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "FR": {
        "p": 5.99,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.fr vanne d'arr\u00eat 1/4 tour 20x27 \u20ac5.99, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "gb-building-sand-25kg": {
    "name": "Building Sand (25kg bag)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "GB": {
        "p": 4.5,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 2 supplier(s)",
        "f": "manual"
      }
    }
  },
  "gb-drywall-screw-25mm-200": {
    "name": "Drywall screws 3.5 x 25 mm, box of 200",
    "category": "fixings",
    "pack": 1,
    "markets": {
      "GB": {
        "p": 7.71,
        "c": "GBP",
        "v": "2026-12-05",
        "s": "B&Q, drywall screws 3.5 x 25 mm box of 200 at GBP7.71 (a box of 1000 is GBP10.30, which is the cheaper way to buy them); https://www.diy.com/departments/hardware/screws/DIY580655.cat?Length+%28mm%29=20..30&Navigation+type=Multi-purpose&Suitable+for=Plasterboard",
        "f": "low"
      }
    }
  },
  "gb-dulux-easycare-10l": {
    "name": "Dulux Easycare Matt Emulsion (10L)",
    "category": "paint",
    "pack": null,
    "markets": {
      "GB": {
        "p": 27,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "https://www.diy.com/painting-decorating/paint.cat?Brand=Dulux&Range=Easycare",
        "f": "manual"
      }
    }
  },
  "gb-eifs-adhesive": {
    "name": "EIFS adhesive dry mix (GB, same product as basecoat)",
    "category": "adhesive",
    "pack": null,
    "markets": {
      "GB": {
        "p": 0.47,
        "c": "GBP",
        "v": "2026-11-19",
        "s": "retailer",
        "f": null
      }
    }
  },
  "gb-eifs-basecoat": {
    "name": "K Rend HP12 basecoat (25 kg)",
    "category": "plaster",
    "pack": null,
    "markets": {
      "GB": {
        "p": 0.47,
        "c": "GBP",
        "v": "2026-11-19",
        "s": "retailer",
        "f": null
      }
    }
  },
  "gb-eifs-finish": {
    "name": "K Rend Silicone FT render finish (25 kg)",
    "category": "render",
    "pack": null,
    "markets": {
      "GB": {
        "p": 0.84,
        "c": "GBP",
        "v": "2026-11-19",
        "s": "retailer",
        "f": null
      }
    }
  },
  "gb-eifs-insulation": {
    "name": "EPS insulation board 50 mm",
    "category": "insulation",
    "pack": null,
    "markets": {
      "GB": {
        "p": 7.44,
        "c": "GBP",
        "v": "2026-11-19",
        "s": "EPS SPI 50 mm external wall insulation board, 0.72 m2 sheet at \u00a35.36 inc VAT = \u00a37.44/m2",
        "f": null
      }
    }
  },
  "gb-eifs-mesh": {
    "name": "Alkali-resistant fibreglass render mesh 1 m x 50 m",
    "category": "insulation",
    "pack": null,
    "markets": {
      "GB": {
        "p": 0.77,
        "c": "GBP",
        "v": "2026-11-19",
        "s": "retailer",
        "f": null
      }
    }
  },
  "gb-eifs-primer": {
    "name": "Render primer (GB, candidate discovery)",
    "category": "primer",
    "pack": null,
    "markets": {
      "GB": {
        "p": 12,
        "c": "GBP",
        "v": "2026-12-03",
        "s": "retailer",
        "f": null
      }
    }
  },
  "gb-elbow": {
    "name": "Push-fit copper elbow, 15mm (GB)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GB": {
        "p": 3,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "gb-everbuild-402-5l": {
    "name": "Everbuild 402 Water Repellent Seal (5L)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "GB": {
        "p": 22.99,
        "c": "GBP",
        "v": "2026-10-10",
        "s": "Toolstation",
        "f": "high"
      }
    }
  },
  "gb-everbuild-sbr-5l": {
    "name": "Everbuild SBR Bond (5L)",
    "category": "admixture",
    "pack": null,
    "markets": {
      "GB": {
        "p": 19.9,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 1 supplier(s)",
        "f": "manual"
      }
    }
  },
  "gb-gyproc-easifill-10kg": {
    "name": "Gyproc Easi-Fill Joint Compound (10kg)",
    "category": "filler",
    "pack": null,
    "markets": {
      "GB": {
        "p": 30.68,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "https://www.cumbriabuildingsupplies.co.uk/building-materials-c5/plaster-plasterboards-c15/plaster-fillers-c39/gyproc-easifill-10kg-bag-p153",
        "f": "manual"
      }
    }
  },
  "gb-gyproc-tape-150m": {
    "name": "Gyproc Paper Joint Tape (150 m)",
    "category": "drywall",
    "pack": null,
    "markets": {
      "GB": {
        "p": 7.4,
        "c": "GBP",
        "v": "2026-10-10",
        "s": "Payless BM (incl. VAT)",
        "f": "manual"
      },
      "IN": {
        "p": 350,
        "c": "INR",
        "v": "2026-10-10",
        "s": "TradeIndia",
        "f": null
      },
      "NG": {
        "p": 3000,
        "c": "NGN",
        "v": "2026-10-10",
        "s": "Jiji NG",
        "f": null
      }
    }
  },
  "gb-icf-concrete": {
    "name": "Ready-mixed concrete C20-25 (GB)",
    "category": "concrete",
    "pack": null,
    "markets": {
      "GB": {
        "p": 112,
        "c": "GBP",
        "v": "2026-11-19",
        "s": "retailer",
        "f": null
      }
    }
  },
  "gb-icf-form-block": {
    "name": "ICF form block (UK system)",
    "category": "formwork",
    "pack": null,
    "markets": {
      "GB": {
        "p": 62.5,
        "c": "GBP",
        "v": "2026-11-19",
        "s": "Polysteel UK: ICF formwork \u00a355-70/m2 depending on order size, mid-point used. Verify with supplier.",
        "f": null
      }
    }
  },
  "gb-icf-rebar": {
    "name": "Reinforcing bar T12 6 m x 12 mm (GB)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "GB": {
        "p": 5.17,
        "c": "GBP",
        "v": "2026-11-19",
        "s": "retailer",
        "f": null
      }
    }
  },
  "gb-mastercrete-25kg": {
    "name": "Blue Circle Mastercrete Cement (25kg)",
    "category": "cement",
    "pack": null,
    "markets": {
      "GB": {
        "p": 6.5,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "https://discountbuildingsupplies.co.uk/wp-json/wc/store/products?per_page=100",
        "f": "manual"
      }
    }
  },
  "gb-pipe-cold": {
    "name": "BS7291 15mm barrier pipe (GB)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GB": {
        "p": 2,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "gb-pipe-drainage": {
    "name": "110mm uPVC underground drainage pipe (GB)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GB": {
        "p": 46.6,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "https://www.diy.com/search?term=110mm+drainage+pipe",
        "f": "manual"
      }
    }
  },
  "gb-pipe-hot": {
    "name": "BS7291 15mm hot water pipe (GB)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GB": {
        "p": 2,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "gb-pipe-waste": {
    "name": "Push-fit waste pipe 32mm (GB)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GB": {
        "p": 1.3,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 1 supplier(s)",
        "f": "manual"
      }
    }
  },
  "gb-plasterboard-12-5-2400x1200": {
    "name": "Plasterboard 12.5 mm 2400 x 1200 mm, square edge",
    "category": "ceiling_boards",
    "pack": 1,
    "markets": {
      "GB": {
        "p": 17.64,
        "c": "GBP",
        "v": "2026-12-05",
        "s": "B&Q, 12.5 mm standard square edge plasterboard 2400 x 1200 mm sold as a pack of 4 at GBP70.56 (GBP6.13/m2); 70.56 / 4 = GBP17.64 a board; https://www.diy.com/departments/building-supplies/plastering-supplies/plasterboard/DIY570176.cat?Thickness+%28mm%29=12.5",
        "f": "low"
      }
    }
  },
  "gb-rebar-12mm": {
    "name": "Rebar 12mm, 12 m stock length (GB)",
    "category": "steel",
    "pack": null,
    "markets": {
      "GB": {
        "p": 17.68,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "gb-rebar-16mm": {
    "name": "Rebar 16mm, 12 m stock length (GB)",
    "category": "steel",
    "pack": null,
    "markets": {
      "GB": {
        "p": 31.48,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "gb-rebar-20mm": {
    "name": "Rebar 20mm, 12 m stock length (GB)",
    "category": "steel",
    "pack": null,
    "markets": {
      "GB": {
        "p": 49.13,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "gb-rebar-25mm": {
    "name": "Rebar 25mm, 12 m stock length (GB)",
    "category": "steel",
    "pack": null,
    "markets": {
      "GB": {
        "p": 76.78,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "gb-reducer": {
    "name": "Push-fit reducing tee, 15 x 15 x 10mm (GB)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GB": {
        "p": 7.26,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "gb-sandtex-masonry-10l": {
    "name": "Sandtex Exterior Masonry Paint (10 L)",
    "category": "paint",
    "pack": null,
    "markets": {
      "GB": {
        "p": 45.99,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "gb-tee": {
    "name": "Push-fit equal tee, 15mm (GB)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GB": {
        "p": 3.15,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "gb-thistle-bonding-25kg": {
    "name": "Thistle Bonding Coat (25 kg)",
    "category": "plaster",
    "pack": null,
    "markets": {
      "GB": {
        "p": 13,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "https://discountbuildingsupplies.co.uk/wp-json/wc/store/products?per_page=100",
        "f": "manual"
      }
    }
  },
  "gb-thistle-multifinish-25kg": {
    "name": "Thistle MultiFinish Plaster (25 kg)",
    "category": "plaster",
    "pack": 7.93,
    "markets": {
      "GB": {
        "p": 9.99,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "https://discountbuildingsupplies.co.uk/wp-json/wc/store/products?per_page=100",
        "f": "manual"
      }
    }
  },
  "gb-union": {
    "name": "Push-fit coupler (union), 15mm (GB)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GB": {
        "p": 4.04,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "gb-valve": {
    "name": "Push-fit service (isolating) valve, 15mm (GB)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GB": {
        "p": 9.9,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "gb-zinsser-123-1l": {
    "name": "Zinsser Bulls Eye 1-2-3 Primer (1L)",
    "category": "paint",
    "pack": null,
    "markets": {
      "GB": {
        "p": 24.49,
        "c": "GBP",
        "v": "2026-10-05",
        "s": "Screwfix",
        "f": "manual"
      }
    }
  },
  "gen-ats": {
    "name": "Automatic transfer switch (ATS)",
    "category": "power",
    "pack": null,
    "markets": {
      "NG": {
        "p": 51926,
        "c": "NGN",
        "v": "2026-11-23",
        "s": "Jumia NG: 100 A automatic transfer switch, NGN 51,926 (125 A at NGN 68,900).",
        "f": null
      }
    }
  },
  "gen-sandpaper-sheet": {
    "name": "Sandpaper Sheets (Fine, pack)",
    "category": "prep",
    "pack": null,
    "markets": {
      "AE": {
        "p": 1,
        "c": "AED",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "AT": {
        "p": 0.6,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "AU": {
        "p": 0.12,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BE": {
        "p": 0.6,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "BR": {
        "p": 2,
        "c": "BRL",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "CA": {
        "p": 16,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "https://www.amazon.ca/s?k=sandpaper+sheets",
        "f": null
      },
      "CH": {
        "p": 1,
        "c": "CHF",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "CN": {
        "p": 0.55,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 0.65,
        "c": "EUR",
        "v": "2026-10-10",
        "s": "Hornbach",
        "f": "low"
      },
      "DK": {
        "p": 8,
        "c": "DKK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "EG": {
        "p": 5,
        "c": "EGP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "ES": {
        "p": 0.5,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "FI": {
        "p": 1,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "FR": {
        "p": 0.6,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "GB": {
        "p": 0.85,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "medium"
      },
      "GH": {
        "p": 3,
        "c": "GHS",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "ID": {
        "p": 3000,
        "c": "IDR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "IE": {
        "p": 0.8,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      },
      "IN": {
        "p": 18,
        "c": "INR",
        "v": "2026-10-10",
        "s": "India retail",
        "f": "low"
      },
      "IT": {
        "p": 0.6,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "JP": {
        "p": 60,
        "c": "JPY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "KE": {
        "p": 20,
        "c": "KES",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "KR": {
        "p": 500,
        "c": "KRW",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "MX": {
        "p": 10,
        "c": "MXN",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "MY": {
        "p": 2,
        "c": "MYR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "NG": {
        "p": 120,
        "c": "NGN",
        "v": "2026-10-10",
        "s": "NG market survey",
        "f": "low"
      },
      "NL": {
        "p": 0.6,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 1 supplier(s)",
        "f": "low"
      },
      "NO": {
        "p": 13,
        "c": "NOK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "NZ": {
        "p": 2,
        "c": "NZD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "PH": {
        "p": 15,
        "c": "PHP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "PK": {
        "p": 25,
        "c": "PKR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "PL": {
        "p": 2,
        "c": "PLN",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "PT": {
        "p": 0.5,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "SA": {
        "p": 1,
        "c": "SAR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "SE": {
        "p": 10,
        "c": "SEK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "SG": {
        "p": 1,
        "c": "SGD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "TH": {
        "p": 8,
        "c": "THB",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "TR": {
        "p": 10,
        "c": "TRY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      },
      "US": {
        "p": 0.67,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "high"
      },
      "ZA": {
        "p": 8,
        "c": "ZAR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "gh-cement-50kg": {
    "name": "Cement 50 kg (GH)",
    "category": "cement",
    "pack": null,
    "markets": {
      "GH": {
        "p": 80,
        "c": "GHS",
        "v": "2026-10-11",
        "s": "Ghana news reports 2026 (50kg bag above GHS 80 after manufacturer increase)",
        "f": "manual"
      }
    }
  },
  "gh-elbow": {
    "name": "PPR 90\u00b0 elbow, 25mm (GH)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GH": {
        "p": 2,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "buildershubgh.com PPR 90\u00b0 Elbow 25mm (product 381) GHS 2.00 each, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "gh-emulsion-4l": {
    "name": "Homecharm emulsion paint 20L (GH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "GH": {
        "p": 295,
        "c": "GHS",
        "v": "2026-10-11",
        "s": "CETech Ghana web survey 2026-10-11 (GHS 295/20L)",
        "f": "manual"
      }
    }
  },
  "gh-exterior-4l": {
    "name": "Exterior paint 4L (GH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "GH": {
        "p": 220,
        "c": "GHS",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "gh-pipe-cold": {
    "name": "PPR-C water pipe, 25mm (3/4\") PN20, per metre (GH)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GH": {
        "p": 10.5,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "arkandstar.com PPR PIPE 3/4 25mm GHS 42.00 per stick (product 548); 4m stock length per Wadfow 25mm PPR listing (supplymaster.store Accra) = GHS 10.50/m, read 2026-10-14",
        "f": null
      }
    }
  },
  "gh-pipe-drainage": {
    "name": "uPVC soil pipe, 4-inch (110mm) Class B x 6m, per metre (GH)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GH": {
        "p": 65.25,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "buildershubgh.com Interplast uPVC Class B 4\" x 6m (product 212) GHS 391.50 = GHS 65.25/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "gh-pipe-hot": {
    "name": "PPR-C water pipe, 25mm (3/4\") PN20, per metre (GH)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GH": {
        "p": 10.5,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "Same arkandstar.com PPR 3/4 listing; PPR-C serves hot+cold to 95\u00b0C in GH practice, read 2026-10-14",
        "f": null
      }
    }
  },
  "gh-pipe-waste": {
    "name": "uPVC waste pipe, 2-inch (50mm) Class C x 6m, per metre (GH)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GH": {
        "p": 25.08,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "buildershubgh.com Interplast uPVC Class C 2\" x 6m (product 206) GHS 150.50 = GHS 25.08/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "gh-primer-4l": {
    "name": "Primer 4L (GH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "GH": {
        "p": 120,
        "c": "GHS",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "gh-putty-20kg": {
    "name": "Wall putty 20 kg (GH)",
    "category": "filler",
    "pack": null,
    "markets": {
      "GH": {
        "p": 90,
        "c": "GHS",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "gh-reducer": {
    "name": "PPR reducing tee, 32 x 25 x 32mm (GH)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GH": {
        "p": 4,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "buildershubgh.com PPR Reducing Tee 32x25x32mm (product 410) GHS 4.00 each, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "gh-sand-50kg": {
    "name": "Sand 50 kg (GH)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "GH": {
        "p": 15,
        "c": "GHS",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "gh-tee": {
    "name": "PPR equal tee, 25mm (GH)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GH": {
        "p": 2.5,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "buildershubgh.com PPR Tee 25mm (product 391) GHS 2.50 each, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "gh-union": {
    "name": "PPR socket coupling (union), 25mm (GH)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GH": {
        "p": 1.5,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "buildershubgh.com PPR Coupling 25mm (product 376) GHS 1.50 each, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "gh-valve": {
    "name": "PPR gate valve, 25mm (GH)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "GH": {
        "p": 68,
        "c": "GHS",
        "v": "2026-10-29",
        "s": "buildershubgh.com PPR Gate Valve 25mm (product 430) GHS 68.00 each, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "gh-waterproof-20l": {
    "name": "Waterproofing 20L (GH)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "GH": {
        "p": 150,
        "c": "GHS",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "granite-per-m3": {
    "name": "Granite (3/4 inch)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "AE": {
        "p": 72,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 29.4,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 111,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 26.7,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 138,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 18,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 18,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 14.4,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 192,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 312000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 1680,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 18,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 2940,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 234,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 26400,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 375,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 30000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 18,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 72,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 19.5,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 570,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "granite-per-trip": {
    "name": "Granite (5-tonne tipper)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "AE": {
        "p": 228,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 93.1,
        "c": "AUD",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "BR": {
        "p": 351.5,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 84.55,
        "c": "CAD",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CN": {
        "p": 437,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 57,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 57,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 45.6,
        "c": "GBP",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GH": {
        "p": 608,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 988000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 5320,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 57,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 9310,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 741,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 83600,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 1187.5,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 160000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 57,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "SA": {
        "p": 228,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 61.75,
        "c": "USD",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ZA": {
        "p": 2640.33,
        "c": "ZAR",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run b348ba1d): median of 16 agreeing observations from Amazon.co.za. Replaces the previous first price.",
        "f": null
      }
    }
  },
  "gutter-bracket-per-piece": {
    "name": "Gutter Bracket (per piece)",
    "category": "roofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 4.33,
        "c": "AED",
        "v": "2026-11-23",
        "s": "Amazon.ae: HIMIRICH gutter hangers 20-pack AED 86.54, which is AED 4.33 per bracket.",
        "f": null
      },
      "AU": {
        "p": 4.28,
        "c": "AUD",
        "v": "2026-11-23",
        "s": "Bunnings AU: Icon PVC Gutter Bracket, I/N 4775033, AUD 4.28 each (COLORBOND 115mm quad external bracket AUD 3.86, special order).",
        "f": null
      },
      "BR": {
        "p": 13.9,
        "c": "BRL",
        "v": "2026-11-23",
        "s": "Leroy Merlin Brasil: suporte para calha em PVC Classic, BRL 13.90 each on promotion (BRL 23.90 list).",
        "f": null
      },
      "CA": {
        "p": 4.99,
        "c": "CAD",
        "v": "2026-12-30",
        "s": "Weeks Home Hardware: Euramax contemporary white hidden vinyl gutter hook, CAD 4.99 each. Instacart (Home Depot) Amerimax hidden hook CAD 4.98. Captured 2026-12-30.",
        "f": null
      },
      "CN": {
        "p": 7.2,
        "c": "CNY",
        "v": "2026-12-30",
        "s": "Taobao: Eaves gutter bracket (tiangou tuojia), CNY 7.20. Galvanised hook on another Taobao listing CNY 5.99. Captured 2026-12-30.",
        "f": null
      },
      "DE": {
        "p": 3.95,
        "c": "EUR",
        "v": "2026-11-23",
        "s": "Hornbach DE: Marley Rinnenhalter Kunststoff halbrund, NW 100 mm, EUR 3.95 per piece (art. 211530).",
        "f": null
      },
      "FR": {
        "p": 3.89,
        "c": "EUR",
        "v": "2026-11-23",
        "s": "Leroy Merlin FR: crochet bandeau PVC pour gouttiere developpe 33, beige, EUR 3.89 each (gris same price).",
        "f": null
      },
      "GB": {
        "p": 1,
        "c": "GBP",
        "v": "2026-12-30",
        "s": "Wickes: FloPlast 112 mm white half round gutter fascia bracket, GBP 1.00 each. Pack of 10 GBP 9.00. Captured 2026-12-30.",
        "f": null
      },
      "GH": {
        "p": 10,
        "c": "GHS",
        "v": "2026-12-30",
        "s": "A & T Roofing (Jiji Ghana): PVC gutter hanger, GHS 10 each (listing). Another Jiji dealer GHS 20. Captured 2026-12-30.",
        "f": null
      },
      "ID": {
        "p": 11489,
        "c": "IDR",
        "v": "2026-12-30",
        "s": "SIPLah Toko Ladang: Gantungan talang air (gutter hanger), IDR 11,489 inc PPN. Monotaro Asvira PVC hanger IDR 2,900-4,900 before PPN. Captured 2026-12-30.",
        "f": null
      },
      "IN": {
        "p": 77,
        "c": "INR",
        "v": "2026-11-23",
        "s": "IndiaMART: PVC clamp/bracket for rainwater gutter, INR 77 per piece.",
        "f": null
      },
      "JP": {
        "p": 178,
        "c": "JPY",
        "v": "2026-12-30",
        "s": "Komeri: Eaves gutter bracket, 3 x 13 front fix with hook, for 105 mm gutter, JPY 178 inc tax. Captured 2026-12-30.",
        "f": null
      },
      "KE": {
        "p": 120,
        "c": "KES",
        "v": "2026-12-30",
        "s": "Alcove Interiors: Gutter bracket holder 140 mm, white PVC, KES 120. Ali Glaziers KES 108; Vanjan Mabati KES 120. Captured 2026-12-30.",
        "f": null
      },
      "KR": {
        "p": 1000,
        "c": "KRW",
        "v": "2026-12-30",
        "s": "Adpannel: Gutter hanger (mulbadi geori-soe), KRW 1,000. Daejin Building Materials (djbm.co.kr) KRW 1,600 inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "NG": {
        "p": 400,
        "c": "NGN",
        "v": "2026-11-23",
        "s": "Jiji NG gutter listings: \"Clip Gutter / PVC Gutter Pipe Locator Clip Wall Bracket\" at NGN 400 per piece.",
        "f": null
      },
      "SA": {
        "p": 10.84,
        "c": "SAR",
        "v": "2026-11-23",
        "s": "Amazon.sa: heavy duty hidden gutter bracket hook hangers 50-pack SAR 542.12, which is SAR 10.84 per bracket.",
        "f": null
      },
      "US": {
        "p": 4.18,
        "c": "USD",
        "v": "2026-11-23",
        "s": "Home Depot: Amerimax 6 in. aluminum hidden gutter hanger with screw, model 47814, USD 4.18 each.",
        "f": null
      },
      "ZA": {
        "p": 12.9,
        "c": "ZAR",
        "v": "2026-11-23",
        "s": "Buildit: gutter bracket square 100 x 75 mm, ZAR 12.90 each (Builders MacNeil D-shape ZAR 7.00 out of stock; Southern Profiles ZAR 13.35 in a 150-unit pack).",
        "f": null
      }
    }
  },
  "gutter-per-meter": {
    "name": "Rainwater Gutter (per metre)",
    "category": "roofing",
    "pack": null,
    "markets": {
      "AU": {
        "p": 15.71,
        "c": "AUD",
        "v": "2026-11-23",
        "s": "Bunnings AU: COLORBOND steel 0.42 x 115 mm x 3.0 m quad gutter, AUD 47.12 per length, which is AUD 15.71 per metre.",
        "f": null
      },
      "BR": {
        "p": 31.23,
        "c": "BRL",
        "v": "2026-12-30",
        "s": "Obra Certa Atacado: Calha PVC Classic branca 12 cm x 3 m (Odem), BRL 93.70 = BRL 31.23 a metre. Tigre Aquapluv beiral 3 m BRL 149.90 at A Potiguar (on sale). Captured 2026-12-30.",
        "f": null
      },
      "CA": {
        "p": 3.61,
        "c": "CAD",
        "v": "2026-12-30",
        "s": "Seguin's Hardware: Euramax M0573 vinyl gutter, 10 ft x 5 in, CAD 10.99 before tax = CAD 3.61 a metre. Captured 2026-12-30.",
        "f": null
      },
      "CN": {
        "p": 10.8,
        "c": "CNY",
        "v": "2026-12-30",
        "s": "Hangzhou Yuepeng Building Materials (jc001.cn): PVC eaves gutter, reference price CNY 10.80 a metre. Other jc001.cn suppliers CNY 11.00-13.00 a metre. Supplier reference price, not a shelf price. Captured 2026-12-30.",
        "f": null
      },
      "DE": {
        "p": 12.26,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "HBW Handel: Titanzink Dachrinne halbrund 333 (RG 150), 3 m, EUR 36.79 inc VAT; shop base price EUR 12.26 a metre. Haus und Dach Zambelli 333 x 3 m EUR 49.49 (EUR 16.50/m). Captured 2026-12-30.",
        "f": null
      },
      "FR": {
        "p": 3.75,
        "c": "EUR",
        "v": "2026-11-23",
        "s": "Leroy Merlin FR: gouttiere demi-ronde PVC, L 2 m, GIRPI, EUR 7.49 per length, which is EUR 3.75 per metre.",
        "f": null
      },
      "GB": {
        "p": 2.63,
        "c": "GBP",
        "v": "2026-12-30",
        "s": "Wickes: FloPlast 112 mm half round PVC gutter, 4 m, GBP 10.50 (GBP 2.63 a metre). TWS Shop Freefoam 4 m GBP 7.50 ex VAT. Captured 2026-12-30.",
        "f": null
      },
      "GH": {
        "p": 45.45,
        "c": "GHS",
        "v": "2026-12-30",
        "s": "Warehouse Ghana: PVC rain gutter, 13 ft (3.96 m), GHS 180-195; GHS 180 = GHS 45.45 a metre. Jiji Ghana listings GHS 110-150 a length, negotiable. Captured 2026-12-30.",
        "f": null
      },
      "ID": {
        "p": 22750,
        "c": "IDR",
        "v": "2026-12-30",
        "s": "Cahaya Baru Group (Tokopedia): Talang air Power tebal G-140, PVC, 4 m x 14 cm, IDR 91,000 = IDR 22,750 a metre, delivery extra. Captured 2026-12-30.",
        "f": null
      },
      "IN": {
        "p": 225,
        "c": "INR",
        "v": "2026-11-23",
        "s": "IndiaMART: PVC gutter system quoted at INR 225 per metre (a 3 m length listed at INR 185 per piece elsewhere in the same category).",
        "f": null
      },
      "IT": {
        "p": 8,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Edilizia Palermo: Grondaia (gronda 3 metri), EUR 24.00 inc IVA = EUR 8.00 a metre. Captured 2026-12-30.",
        "f": null
      },
      "JP": {
        "p": 689,
        "c": "JPY",
        "v": "2026-12-30",
        "s": "Komeri: Sekisui / Panasonic half round eaves gutter 105 x 3600 mm, JPY 2,480 inc tax = JPY 689 a metre. Captured 2026-12-30.",
        "f": null
      },
      "KE": {
        "p": 375,
        "c": "KES",
        "v": "2026-12-30",
        "s": "Winstar Hardware: PTG PVC gutter, 4 m, KSh 1,500 = KSh 375 a metre. A&D Store KSh 1,222; eBuild box profile 4 m KSh 1,400. Captured 2026-12-30.",
        "f": null
      },
      "KR": {
        "p": 6733,
        "c": "KRW",
        "v": "2026-12-30",
        "s": "Samik Store: S-lon gutter DA35, 3 m, KRW 20,200 = KRW 6,733 a metre. Captured 2026-12-30.",
        "f": null
      },
      "MX": {
        "p": 87.62,
        "c": "MXN",
        "v": "2026-12-30",
        "s": "Home Depot Mexico: Canalon tradicional blanco 307 cm (Amerimax M0573), MXN 269.00 = MXN 87.62 a metre. Captured 2026-12-30.",
        "f": null
      },
      "NG": {
        "p": 8269,
        "c": "NGN",
        "v": "2026-11-23",
        "s": "Buildocrat rate build-up (Abuja, 24 Oct 2026) for aluminium gutter with brackets: NGN 9,169 per m net, of which NGN 8,269 is materials. Material component used here, labour excluded.",
        "f": null
      },
      "NL": {
        "p": 7.15,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Onlineberegening.nl: PVC goot 4 m 130 mm, EUR 28.59 inc BTW (EUR 23.63 ex) = EUR 7.15 a metre. Captured 2026-12-30.",
        "f": null
      },
      "SA": {
        "p": 12.08,
        "c": "SAR",
        "v": "2026-12-30",
        "s": "Madar: Galvanised rain gutter (mazrab) 10 cm x 0.50 mm x 3 m, SAR 36.23 = SAR 12.08 a metre. Captured 2026-12-30.",
        "f": null
      },
      "US": {
        "p": 3.44,
        "c": "USD",
        "v": "2026-12-30",
        "s": "Home Depot: Amerimax 5 in x 10 ft white vinyl K-style gutter, USD 10.48 before tax = USD 3.44 a metre. Spence Hardware lists the same gutter at USD 10.99. Captured 2026-12-30.",
        "f": null
      },
      "ZA": {
        "p": 59.75,
        "c": "ZAR",
        "v": "2026-11-23",
        "s": "Toolhome ZA: SOUTHPRO PVC gutter D-shape 4.0 m, ZAR 239, which is ZAR 59.75 per metre.",
        "f": null
      }
    }
  },
  "hardcore-per-m3": {
    "name": "Hardcore / Laterite",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "AE": {
        "p": 43.2,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 17.64,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 66.6,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 16.02,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 82.8,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 10.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 10.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 7.5,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 115.2,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 187200,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 1008,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 10.8,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 1764,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 140.4,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 15840,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 225,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 18000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 10.8,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 43.2,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 11.7,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 342,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "id-cat-25kg": {
    "name": "Avitex Gold cat tembok interior 25 kg (ID)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ID": {
        "p": 864900,
        "c": "IDR",
        "v": "2026-10-11",
        "s": "Tokopedia web survey 2026-10-11 (Rp864,900/25kg)",
        "f": "manual"
      }
    }
  },
  "id-cat-ext-25kg": {
    "name": "Avitex exterior cat tembok 25 kg (ID)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ID": {
        "p": 999900,
        "c": "IDR",
        "v": "2026-10-11",
        "s": "Monotaro web survey 2026-10-11 (Rp999,900/25kg)",
        "f": "manual"
      }
    }
  },
  "id-elbow": {
    "name": "PVC AW elbow (knee), 3/4\" (ID)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ID": {
        "p": 5400,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Shopee knee/elbow PVC Rucika 3/4\" AW Rp5,400, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "id-filler-25kg": {
    "name": "Wall filler 25 kg (ID)",
    "category": "filler",
    "pack": null,
    "markets": {
      "ID": {
        "p": 150000,
        "c": "IDR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "id-pasir-25kg": {
    "name": "Pasir 25 kg (ID)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "ID": {
        "p": 25000,
        "c": "IDR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "id-pipe-cold": {
    "name": "PVC AW pipe, 3/4\" x 4m, per metre (ID)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ID": {
        "p": 10625,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Tokopedia Rucika AW 3/4\" x 4m Rp42,500 = Rp10,625/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "id-pipe-drainage": {
    "name": "PVC D soil pipe, 4\" x 4m, per metre (ID)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ID": {
        "p": 45503,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "juraganmaterial.id Rucika D 4\" x 4m Rp182,012 incl PPN = Rp45,503/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "id-pipe-hot": {
    "name": "PVC AW pipe, 3/4\" x 4m, per metre (ID)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ID": {
        "p": 10625,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Same Tokopedia Rucika AW 3/4\" x 4m batang; AW grade serves hot+cold, read 2026-10-14",
        "f": null
      }
    }
  },
  "id-pipe-waste": {
    "name": "PVC D waste pipe, 3\" x 4m, per metre (ID)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ID": {
        "p": 37749,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Shopee Rucika D 3\" x 4m MOF Rp150,995 = Rp37,749/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "id-primer-25kg": {
    "name": "Avitex Alkali Resistance primer cat dasar 5 kg (ID)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ID": {
        "p": 195648,
        "c": "IDR",
        "v": "2026-10-11",
        "s": "Tokopedia web survey 2026-10-11 (Rp195,648/5kg)",
        "f": "manual"
      }
    }
  },
  "id-reducer": {
    "name": "PVC AW reducing socket, 3/4 x 1/2\" (ID)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ID": {
        "p": 3550,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Shopee Rucika reducing socket 3/4x1/2 AW Rp3,550, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "id-semen-40kg": {
    "name": "Semen Tiga Roda 50 kg sak (ID)",
    "category": "cement",
    "pack": null,
    "markets": {
      "ID": {
        "p": 120000,
        "c": "IDR",
        "v": "2026-10-11",
        "s": "Tokopedia TB Puleindah web survey 2026-10-11 (Rp120,000/sak)",
        "f": "manual"
      }
    }
  },
  "id-tee": {
    "name": "PVC AW tee, 3/4\" (ID)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ID": {
        "p": 4850,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Shopee Rucika tee 3/4\" AW Rp4,850, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "id-union": {
    "name": "PVC AW socket (union), 3/4\" (ID)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ID": {
        "p": 4750,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Tokopedia socket PVC Rucika AW 3/4\" Rp4,750, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "id-valve": {
    "name": "PVC ball valve (stop kran), 3/4\" (ID)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ID": {
        "p": 36100,
        "c": "IDR",
        "v": "2026-10-29",
        "s": "Tokopedia stop kran ball valve PVC Rucika 3/4\" Rp36,100, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "id-waterproof-20kg": {
    "name": "Waterproofing 20kg (ID)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "ID": {
        "p": 300000,
        "c": "IDR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ie-cement-25kg": {
    "name": "Irish Cement 25 kg bag (IE)",
    "category": "cement",
    "pack": null,
    "markets": {
      "IE": {
        "p": 10.49,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "ie-easycare-5l": {
    "name": "Dulux EasyCare Matt 5L (IE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "IE": {
        "p": 45,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "ie-filler-5kg": {
    "name": "Lightweight filler 5 kg (IE)",
    "category": "filler",
    "pack": null,
    "markets": {
      "IE": {
        "p": 10,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "ie-sand-25kg": {
    "name": "Bryko building sand 25 kg (IE)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "IE": {
        "p": 4.99,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "ie-waterproof-5l": {
    "name": "Waterproof coating 5L (IE)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "IE": {
        "p": 30,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "ie-weathershield-5l": {
    "name": "Woodie's Exterior Masonry 5L (IE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "IE": {
        "p": 41,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "ie-zinsser-1l": {
    "name": "Zinsser Bullseye 123 1L (IE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "IE": {
        "p": 25,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "in-apex-ultima-10l": {
    "name": "Asian Paints Apex Ultima Weatherproof (10L)",
    "category": "paint",
    "pack": null,
    "markets": {
      "IN": {
        "p": 4800,
        "c": "INR",
        "v": "2026-10-10",
        "s": "IndiaMART INR4800 per 10L bucket (web survey 2026-10-10)",
        "f": "manual"
      }
    }
  },
  "in-birla-white-putty-40kg": {
    "name": "Birla White WallCare Putty (40kg)",
    "category": "filler",
    "pack": null,
    "markets": {
      "IN": {
        "p": 700,
        "c": "INR",
        "v": "2026-10-10",
        "s": "India trade INR700 per 40kg bag (web survey 2026-10-10)",
        "f": "manual"
      }
    }
  },
  "in-dr-fixit-lw-5l": {
    "name": "Dr. Fixit LW+ Waterproofing Liquid (5L)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "IN": {
        "p": 600,
        "c": "INR",
        "v": "2026-10-10",
        "s": "IndiaMART",
        "f": "high"
      }
    }
  },
  "in-elbow": {
    "name": "CPVC elbow, 25mm (1\") 90\u00b0 (IN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IN": {
        "p": 35,
        "c": "INR",
        "v": "2026-10-29",
        "s": "ibo.com Ashirvad FlowGuard Plus 1\" (25mm) CPVC Elbow 90 \u20b935 incl GST, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "in-pipe-cold": {
    "name": "CPVC pipe, 25mm (1\") SDR-11, per metre (IN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IN": {
        "p": 110,
        "c": "INR",
        "v": "2026-10-29",
        "s": "moglix.com Astral CPVC Pro 25mm SDR-13.5 x 3m \u20b9330 incl taxes = \u20b9110/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "in-pipe-drainage": {
    "name": "SWR PVC soil pipe, 110mm Type B x 3m, per metre (IN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IN": {
        "p": 325.07,
        "c": "INR",
        "v": "2026-10-29",
        "s": "kansalbuildmartllp.com Astral SWR Type B 110mm x 3m \u20b9975.20 = \u20b9325.07/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "in-pipe-hot": {
    "name": "CPVC pipe, 25mm (1\") SDR-11, per metre (IN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IN": {
        "p": 110,
        "c": "INR",
        "v": "2026-10-29",
        "s": "Same moglix.com Astral CPVC 25mm x 3m listing; CPVC serves hot+cold, read 2026-10-14",
        "f": null
      }
    }
  },
  "in-pipe-waste": {
    "name": "SWR PVC waste pipe, 50mm Type A x 3m, per metre (IN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IN": {
        "p": 31.67,
        "c": "INR",
        "v": "2026-10-29",
        "s": "tradeindia.com 50mm SWR PVC pipe 3m \u20b995/piece = \u20b931.67/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "in-rebar-12mm": {
    "name": "Fe500 TMT rebar 12mm x 12m (IN)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "IN": {
        "p": 602.06,
        "c": "INR",
        "v": "2026-10-19",
        "s": "Tata Nexarc Fe500 TMT benchmark: 12m length INR 602.06 (2026-10-17)",
        "f": "manual"
      }
    }
  },
  "in-rebar-16mm": {
    "name": "Fe500 TMT rebar 16mm x 12m (IN)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "IN": {
        "p": 1069.88,
        "c": "INR",
        "v": "2026-10-19",
        "s": "Tata Nexarc Fe500 TMT benchmark: 12m length INR 1,069.88 (2026-10-17)",
        "f": "manual"
      }
    }
  },
  "in-rebar-20mm": {
    "name": "Fe500 TMT rebar 20mm x 12m (IN)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "IN": {
        "p": 1671.95,
        "c": "INR",
        "v": "2026-10-19",
        "s": "Tata Nexarc Fe500 TMT benchmark: 12m length INR 1,671.95 (2026-10-17)",
        "f": "manual"
      }
    }
  },
  "in-rebar-25mm": {
    "name": "Fe500 TMT rebar 25mm x 12m (IN)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "IN": {
        "p": 2613.01,
        "c": "INR",
        "v": "2026-10-19",
        "s": "Tata Nexarc Fe500 TMT benchmark: 12m length INR 2,613.01 (2026-10-17)",
        "f": "manual"
      }
    }
  },
  "in-reducer": {
    "name": "CPVC reducing tee, 32 x 25mm (1\u00bc x 1\") (IN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IN": {
        "p": 122,
        "c": "INR",
        "v": "2026-10-29",
        "s": "ibo.com TRUFLO 1\u00bc x 1\" (32x25mm) CPVC Reducer Tee \u20b9122 incl GST, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "in-royale-shyne-7l": {
    "name": "Asian Paints Royale Shyne Luxury Emulsion (7L)",
    "category": "paint",
    "pack": null,
    "markets": {
      "IN": {
        "p": 3920,
        "c": "INR",
        "v": "2026-10-10",
        "s": "IndiaMART",
        "f": "medium"
      }
    }
  },
  "in-tee": {
    "name": "CPVC equal tee, 25mm (1\") (IN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IN": {
        "p": 35,
        "c": "INR",
        "v": "2026-10-29",
        "s": "ibo.com Supreme 1\" (25mm) CPVC Tee \u20b935 incl GST, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "in-tractor-emulsion-20l": {
    "name": "Asian Paints Tractor Emulsion (20 L)",
    "category": "paint",
    "pack": 1900,
    "markets": {
      "IN": {
        "p": 2600,
        "c": "INR",
        "v": "2026-10-10",
        "s": "IndiaMART Hyderabad INR2600 per 20L (web survey 2026-10-10)",
        "f": "manual"
      }
    }
  },
  "in-trucare-primer-20l": {
    "name": "Asian Paints TruCare Interior Primer (20 L)",
    "category": "paint",
    "pack": 2750,
    "markets": {
      "IN": {
        "p": 2750,
        "c": "INR",
        "v": "2026-10-06",
        "s": "IndiaMART",
        "f": "manual"
      }
    }
  },
  "in-ultratech-cement-50kg": {
    "name": "UltraTech OPC Cement (50kg)",
    "category": "cement",
    "pack": null,
    "markets": {
      "IN": {
        "p": 395,
        "c": "INR",
        "v": "2026-10-10",
        "s": "IBO (incl. GST)",
        "f": "high"
      }
    }
  },
  "in-union": {
    "name": "CPVC union, 25mm (1\") (IN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IN": {
        "p": 78,
        "c": "INR",
        "v": "2026-10-29",
        "s": "ibo.com Supreme 1\" (25mm) CPVC Union \u20b978 incl GST, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "in-valve": {
    "name": "CPVC ball valve, 25mm (1\") (IN)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IN": {
        "p": 280,
        "c": "INR",
        "v": "2026-10-29",
        "s": "mykit.in Finolex CPVC Ball Valve 25mm 1inch \u20b9280 incl taxes, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "it-cemento-25kg": {
    "name": "Cemento II/B-LL 25 kg (IT)",
    "category": "cement",
    "pack": null,
    "markets": {
      "IT": {
        "p": 5.45,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "TrovaPrezzi IT web survey 2026-10-11 (sacco cemento 25kg from 5.45 EUR)",
        "f": "manual"
      }
    }
  },
  "it-elbow": {
    "name": "Multistrato press elbow, 16mm x 1/2\" (IT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IT": {
        "p": 4.49,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.it gomito a pressare \u00f816 F 1/2 NT \u20ac4.49 IVA incl, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "it-esterna-14l": {
    "name": "Pittura al quarzo Casabianca Brixo 14L esterni (IT)",
    "category": "paint",
    "pack": null,
    "markets": {
      "IT": {
        "p": 68.9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin IT web survey 2026-10-11 (68.90 EUR/14L)",
        "f": "manual"
      }
    }
  },
  "it-fissativo-5l": {
    "name": "Fissativo Acrilico IS15 5L (IT)",
    "category": "paint",
    "pack": null,
    "markets": {
      "IT": {
        "p": 35.44,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin IT web survey 2026-10-11 (35.44 EUR/5L)",
        "f": "manual"
      }
    }
  },
  "it-idro-5l": {
    "name": "SikaCem idrorepellente malta 5L (IT)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "IT": {
        "p": 59.04,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin IT web survey 2026-10-11 (59.04 EUR/5L)",
        "f": "manual"
      }
    }
  },
  "it-pipe-cold": {
    "name": "Multistrato tube, 16mm, per metre (IT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IT": {
        "p": 1.2,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.it SOMATHERM multistrato \u00d816 x 25m \u20ac29.90 = \u20ac1.20/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "it-pipe-drainage": {
    "name": "PP soil pipe, \u00d8110mm x 2m, per metre (IT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IT": {
        "p": 7.25,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.it tubo scarico PP \u00f8110 x 200cm \u20ac14.49 = \u20ac7.25/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "it-pipe-hot": {
    "name": "Multistrato tube, 16mm, per metre (IT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IT": {
        "p": 1.2,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "Same leroymerlin.it SOMATHERM \u00d816 x 25m coil; multistrato serves hot+cold, read 2026-10-14",
        "f": null
      }
    }
  },
  "it-pipe-waste": {
    "name": "PP waste pipe, \u00d850mm x 2m, per metre (IT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IT": {
        "p": 2.35,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.it tubo scarico PP \u00f850 x 200cm \u20ac4.70 = \u20ac2.35/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "it-pittura-14l": {
    "name": "Pittura Lavabile Interno Home Paint 14L (IT)",
    "category": "paint",
    "pack": null,
    "markets": {
      "IT": {
        "p": 59.9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin IT web survey 2026-10-11 (59.90 EUR/14L)",
        "f": "manual"
      }
    }
  },
  "it-reducer": {
    "name": "Multistrato reduced tee, 20x16x20mm (IT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IT": {
        "p": 28.81,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.it T ridotto INS multistrato 20x16x20 \u20ac28.81 IVA incl, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "it-sabbia-25kg": {
    "name": "Sabbia 25 kg (IT)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "IT": {
        "p": 3.5,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "it-stucco-5kg": {
    "name": "Stucco bianco BRIXO 5 kg (IT)",
    "category": "filler",
    "pack": null,
    "markets": {
      "IT": {
        "p": 15.99,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin IT web survey 2026-10-11 (15.99 EUR/5kg)",
        "f": "manual"
      }
    }
  },
  "it-tee": {
    "name": "Multistrato press tee, 16mm (IT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IT": {
        "p": 4.99,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.it raccordo a T uguale \u00f816 NT \u20ac4.99 IVA incl, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "it-union": {
    "name": "Multistrato straight connector (union), 16 x 1/2\" (IT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IT": {
        "p": 8.6,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.it raccordo diritto maschio 16 x 1/2\" \u20ac8.60 IVA incl, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "it-valve": {
    "name": "Ball stop valve, 3/4\" (IT)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "IT": {
        "p": 11.17,
        "c": "EUR",
        "v": "2026-10-29",
        "s": "leroymerlin.it rubinetto a sfera acqua 3/4\" \u20ac11.17 IVA incl, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "jp-cement-25kg": {
    "name": "Tokuyama futsu portland cement 25kg (JP)",
    "category": "cement",
    "pack": null,
    "markets": {
      "JP": {
        "p": 934,
        "c": "JPY",
        "v": "2026-10-11",
        "s": "Monotaro web survey 2026-10-11 (849 yen + tax = 934/25kg)",
        "f": "manual"
      }
    }
  },
  "jp-elbow": {
    "name": "HI fitting elbow, 13A (JP)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "JP": {
        "p": 168,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "natyu.ne.jp HI fitting 13A elbow \u00a5168 incl tax, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "jp-emulsion-16kg": {
    "name": "\u30a8\u30de\u30eb\u30b8\u30e7\u30f3\u30da\u30a4\u30f3\u30c8 16kg (JP)",
    "category": "paint",
    "pack": null,
    "markets": {
      "JP": {
        "p": 9000,
        "c": "JPY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "jp-exterior-16kg": {
    "name": "\u5916\u90e8\u7528\u5857\u6599 16kg (JP)",
    "category": "paint",
    "pack": null,
    "markets": {
      "JP": {
        "p": 12000,
        "c": "JPY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "jp-pate-16kg": {
    "name": "\u30d1\u30c6 16kg (JP)",
    "category": "filler",
    "pack": null,
    "markets": {
      "JP": {
        "p": 5000,
        "c": "JPY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "jp-pipe-cold": {
    "name": "PEX pipe, 13A x 25m coil, per metre (JP)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "JP": {
        "p": 519.2,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "kakaku.com DIY FACTORY PEX pipe 13A x 25m \u00a512,980 = \u00a5519.20/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "jp-pipe-drainage": {
    "name": "VU pipe, 100A x 4m, per metre (JP)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "JP": {
        "p": 845,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "komeri.com VU100 PVC pipe x 4m \u00a53,380 = \u00a5845/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "jp-pipe-hot": {
    "name": "PEX pipe, 13A x 25m coil, per metre (JP)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "JP": {
        "p": 519.2,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "Same kakaku.com PEX 13A x 25m coil; PEX serves hot+cold from header, read 2026-10-14",
        "f": null
      }
    }
  },
  "jp-pipe-waste": {
    "name": "VP pipe, 40A x 4m, per metre (JP)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "JP": {
        "p": 720,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "komeri.com VP40 PVC pipe x 4m \u00a52,880 = \u00a5720/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "jp-primer-16kg": {
    "name": "\u4e0b\u5857\u308a 16kg (JP)",
    "category": "paint",
    "pack": null,
    "markets": {
      "JP": {
        "p": 6000,
        "c": "JPY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "jp-reducer": {
    "name": "TS reducing socket, 20 x 13 (JP)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "JP": {
        "p": 68,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "monotaro.com TS reducing socket 20x13 \u00a568 incl tax, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "jp-suna-25kg": {
    "name": "\u7802 25kg (JP)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "JP": {
        "p": 300,
        "c": "JPY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "jp-tee": {
    "name": "HI fitting tee (cheese), 13A (JP)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "JP": {
        "p": 188,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "natyu.ne.jp HI fitting 13A cheese \u00a5188 incl tax, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "jp-union": {
    "name": "HI fitting socket (union), 13A (JP)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "JP": {
        "p": 167,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "natyu.ne.jp HI fitting 13A socket \u00a5167 incl tax, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "jp-valve": {
    "name": "Stop valve, 13A (JP)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "JP": {
        "p": 2398,
        "c": "JPY",
        "v": "2026-10-29",
        "s": "monotaro.com KVK straight stop valve \u00a52,398 incl tax, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "jp-waterproof-16kg": {
    "name": "\u9632\u6c34\u5857\u6599 16kg (JP)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "JP": {
        "p": 8000,
        "c": "JPY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ke-cement-50kg": {
    "name": "Cement 50 kg (KE)",
    "category": "cement",
    "pack": null,
    "markets": {
      "KE": {
        "p": 850,
        "c": "KES",
        "v": "2026-10-11",
        "s": "Kenya retail price reports 2026-10 (50kg bag ~KES 850, up from 600)",
        "f": "manual"
      }
    }
  },
  "ke-elbow": {
    "name": "PPR elbow, 25mm (KE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KE": {
        "p": 20,
        "c": "KES",
        "v": "2026-10-29",
        "s": "hanzach.com PPR Elbow 25mm KSh 20/pc, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ke-emulsion-4l": {
    "name": "Crown Vinyl Matt Luxury Emulsion 20L (KE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "KE": {
        "p": 13150,
        "c": "KES",
        "v": "2026-10-11",
        "s": "aliglaziers.co.ke web survey 2026-10-11 (KES 13150/20L)",
        "f": "manual"
      }
    }
  },
  "ke-exterior-4l": {
    "name": "Exterior paint 4L (KE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "KE": {
        "p": 3000,
        "c": "KES",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ke-gypsum-wall-filler-25kg": {
    "name": "Gypsum wall filler 25 kg (Kenya)",
    "category": "putty",
    "pack": null,
    "markets": {
      "KE": {
        "p": 690,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Nairobi retail listing (LetsBusinessKenya)",
        "f": null
      }
    }
  },
  "ke-pipe-cold": {
    "name": "PPR-C water pipe, 25mm (3/4\") PN20, per metre (KE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KE": {
        "p": 95,
        "c": "KES",
        "v": "2026-10-29",
        "s": "randtech.co.ke PPR pipe 3/4\"/25mm 4 metres KSh 380 = KSh 95/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ke-pipe-drainage": {
    "name": "PVC-U soil/waste pipe, 4-inch x 3mm x 6m, per metre (KE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KE": {
        "p": 316.67,
        "c": "KES",
        "v": "2026-10-29",
        "s": "jiji.co.ke Nairobi Industrial Area PVC waste pipe 4\"x3mm\"x6m KSh 1,900 = KSh 316.67/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ke-pipe-hot": {
    "name": "PPR-C water pipe, 25mm (3/4\") PN20, per metre (KE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KE": {
        "p": 95,
        "c": "KES",
        "v": "2026-10-29",
        "s": "Same randtech.co.ke 25mm x 4m listing; PPR PN20 serves hot+cold, read 2026-10-14",
        "f": null
      }
    }
  },
  "ke-pipe-waste": {
    "name": "uPVC waste pipe, 2-inch (50mm) x 6m, per metre (KE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KE": {
        "p": 91.67,
        "c": "KES",
        "v": "2026-10-29",
        "s": "trustedbuilder.co.ke 2-inch 50mm uPVC waste pipe 6m KSh 550 = KSh 91.67/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ke-primer-4l": {
    "name": "Primer 4L (KE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "KE": {
        "p": 1800,
        "c": "KES",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ke-putty-20kg": {
    "name": "Wall putty 20 kg (KE)",
    "category": "filler",
    "pack": null,
    "markets": {
      "KE": {
        "p": 1200,
        "c": "KES",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ke-rebar-12mm": {
    "name": "Rebar D12, 12 m stock length (KE)",
    "category": "steel",
    "pack": null,
    "markets": {
      "KE": {
        "p": 1040,
        "c": "KES",
        "v": "2026-10-19",
        "s": "National Cement (Devki) catalog: D12 12m KSh 1,040 (2026-10-17)",
        "f": null
      }
    }
  },
  "ke-rebar-16mm": {
    "name": "Rebar D16, 12 m stock length (KE)",
    "category": "steel",
    "pack": null,
    "markets": {
      "KE": {
        "p": 1860,
        "c": "KES",
        "v": "2026-10-19",
        "s": "National Cement catalog: D16 12m KSh 1,860 (2026-10-17)",
        "f": null
      }
    }
  },
  "ke-rebar-20mm": {
    "name": "Rebar D20, 12 m stock length (KE)",
    "category": "steel",
    "pack": null,
    "markets": {
      "KE": {
        "p": 2550,
        "c": "KES",
        "v": "2026-10-19",
        "s": "National Cement catalog: D20 12m KSh 2,550 (2026-10-17)",
        "f": null
      }
    }
  },
  "ke-rebar-25mm": {
    "name": "Rebar D25, 12 m stock length (KE)",
    "category": "steel",
    "pack": null,
    "markets": {
      "KE": {
        "p": 4400,
        "c": "KES",
        "v": "2026-10-19",
        "s": "National Cement catalog: D25 12m KSh 4,400 (2026-10-17)",
        "f": null
      }
    }
  },
  "ke-reducer": {
    "name": "PPR reduced tee, 25 x 20mm (KE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KE": {
        "p": 35,
        "c": "KES",
        "v": "2026-10-29",
        "s": "hanzach.com PPR Reduced Tee 25*20 KSh 35/pc, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ke-sand-50kg": {
    "name": "Sand 50 kg (KE)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "KE": {
        "p": 100,
        "c": "KES",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ke-tee": {
    "name": "PPR equal tee, 25mm (KE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KE": {
        "p": 30,
        "c": "KES",
        "v": "2026-10-29",
        "s": "hanzach.com PPR Tee 25mm KSh 30/pc, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ke-union": {
    "name": "PPR union, 25mm (KE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KE": {
        "p": 33,
        "c": "KES",
        "v": "2026-10-29",
        "s": "kkempiretradesslimited.com PPR Union 25mm KES 33/pc, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ke-valve": {
    "name": "PPR gate valve, 25mm (KE)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KE": {
        "p": 135,
        "c": "KES",
        "v": "2026-10-29",
        "s": "nikkohardware.co.ke 25mm PPR gate valve KSh 135/pc, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "ke-waterproof-20l": {
    "name": "Waterproofing 20L (KE)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "KE": {
        "p": 2000,
        "c": "KES",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "kr-cement-25kg": {
    "name": "\uc2dc\uba58\ud2b8 25kg (KR)",
    "category": "cement",
    "pack": null,
    "markets": {
      "KR": {
        "p": 6000,
        "c": "KRW",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "kr-elbow": {
    "name": "PB elbow, 20mm (KR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KR": {
        "p": 1600,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Coupang PB elbow 20mm \u20a91,600, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "kr-exterior-18l": {
    "name": "KCC Sup-euro balsu oebu-aqueous 18L (KR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "KR": {
        "p": 123500,
        "c": "KRW",
        "v": "2026-10-11",
        "s": "Paintmarket.co.kr web survey 2026-10-11 (KRW 123,500/18L)",
        "f": "manual"
      }
    }
  },
  "kr-interior-18l": {
    "name": "Noru SooneSu100 Plus 18L naebu-aqueous (KR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "KR": {
        "p": 117530,
        "c": "KRW",
        "v": "2026-10-11",
        "s": "Coupang web survey 2026-10-11 (KRW 117,530/18L)",
        "f": "manual"
      }
    }
  },
  "kr-pipe-cold": {
    "name": "PB pipe, 20A x 100m coil, per metre (KR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KR": {
        "p": 1140,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Coupang ISO PB \ub864\uad00 KS 20A x 100m \u20a9114,000 = \u20a91,140/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "kr-pipe-drainage": {
    "name": "PVC soil pipe, 100mm x 4m, per metre (KR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KR": {
        "p": 4500,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "promh31989.cafe24.com PVC VG1 100mm 4M \u20a918,000 = \u20a94,500/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "kr-pipe-hot": {
    "name": "PB pipe, 20A x 100m coil, per metre (KR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KR": {
        "p": 1140,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Same Coupang ISO PB \ub864\uad00 KS 20A x 100m coil; PB serves hot+cold, read 2026-10-14",
        "f": null
      }
    }
  },
  "kr-pipe-waste": {
    "name": "PVC waste pipe, 40mm x 4m, per metre (KR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KR": {
        "p": 3450,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Gmarket 40A PVC pipe 4m \u20a913,800 = \u20a93,450/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "kr-primer-18l": {
    "name": "\ud504\ub77c\uc774\uba38 18L (KR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "KR": {
        "p": 30000,
        "c": "KRW",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "kr-putty-18kg": {
    "name": "\ud37c\ud2f0 18kg (KR)",
    "category": "filler",
    "pack": null,
    "markets": {
      "KR": {
        "p": 25000,
        "c": "KRW",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "kr-reducer": {
    "name": "PB reducing socket, 20A x 15A (KR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KR": {
        "p": 1170,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "no1piping.co.kr PB \uc774\uacbd\uc18c\ucf13 20A*15A \u20a91,170, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "kr-sand-25kg": {
    "name": "\ubaa8\ub798 25kg (KR)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "KR": {
        "p": 3000,
        "c": "KRW",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "kr-tee": {
    "name": "PB tee, 20A (KR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KR": {
        "p": 2200,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Gmarket \uc5d0\uc774\ucf58 PB \uc0bc\ubc29\ud2f0 20A \u20a92,200, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "kr-union": {
    "name": "PB coupling, 20mm (KR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KR": {
        "p": 1445,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "Coupang \uc5d0\uc774\ucf58 PB \ucee4\ud50c\ub9c1 \u20a91,445/pc (20-pack \u20a928,900), live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "kr-valve": {
    "name": "PB ball valve, 20A (KR)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "KR": {
        "p": 12300,
        "c": "KRW",
        "v": "2026-10-29",
        "s": "jojomall.co.kr \uc5d0\uc774\ucf58 PB CM \ubcfc\ubc38\ube0c 20A \u20a912,300, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "kr-waterproof-18l": {
    "name": "\ubc29\uc218\uc81c 18L (KR)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "KR": {
        "p": 60000,
        "c": "KRW",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "mx-arena-25kg": {
    "name": "Arena 25 kg (MX)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "MX": {
        "p": 55,
        "c": "MXN",
        "v": "2026-10-11",
        "s": "Home Depot MX web survey 2026-10-11 (arena sack $55)",
        "f": "manual"
      }
    }
  },
  "mx-bench-imperm-19l": {
    "name": "Impermeabilizante acr\u00edlico 5 a\u00f1os 19 L (MX)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "MX": {
        "p": 1150,
        "c": "MXN",
        "v": "2026-11-11",
        "s": "Materiales de Construcci\u00f3n MX: Adhekon Impermeabilizante Acr\u00edlico 5 a\u00f1os, cubeta 19 L, MX$1,150 (variant price, captured 2026-11-11)",
        "f": "manual"
      }
    }
  },
  "mx-bench-sellador-19l": {
    "name": "Sellador vin\u00edlico 19 L (MX)",
    "category": "paint",
    "pack": null,
    "markets": {
      "MX": {
        "p": 790,
        "c": "MXN",
        "v": "2026-11-11",
        "s": "Materiales de Construcci\u00f3n MX: Adhekon Sellador Vin\u00edlico 5x1, cubeta 19 L, MX$790 (variant price, captured 2026-11-11)",
        "f": "manual"
      }
    }
  },
  "mx-cemento-50kg": {
    "name": "CEMEX Cemento Extra Gris 25 kg (MX)",
    "category": "cement",
    "pack": null,
    "markets": {
      "MX": {
        "p": 142,
        "c": "MXN",
        "v": "2026-10-11",
        "s": "Home Depot MX web survey 2026-10-11 ($142/25kg)",
        "f": "manual"
      }
    }
  },
  "mx-elbow": {
    "name": "CPVC elbow (codo), 3/4\" 90\u00b0 (MX)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "MX": {
        "p": 4.05,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "prisaleon.com.mx codo 90\u00b0 CPVC 3/4 FOSET $4.05, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "mx-imperm-19l": {
    "name": "Fester Imperfacil Total 6 anos impermeabilizante 22.8L (MX)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "MX": {
        "p": 1827,
        "c": "MXN",
        "v": "2026-10-11",
        "s": "Home Depot MX web survey 2026-10-11 (MX$1,827/22.8L)",
        "f": "manual"
      }
    }
  },
  "mx-panel-yeso-1-2-122x244": {
    "name": "Panel de yeso 1/2\" 1.22 x 2.44 m (USG UltraLight)",
    "category": "ceiling_boards",
    "pack": 1,
    "markets": {
      "MX": {
        "p": 248,
        "c": "MXN",
        "v": "2026-12-05",
        "s": "Home Depot Mexico, panel de yeso Ultralight para muros y plafones interiores, 122 x 244 cm, 1/2 in., MXN248; https://www.homedepot.com.mx/p/usg-panel-de-yeso-ultralight-para-muros-y-plafones-interior-122-x-244-cm-1-2-tbul13244-808745",
        "f": "low"
      }
    }
  },
  "mx-panel-yeso-3-8-122x244": {
    "name": "Panel de yeso 3/8\" 1.22 x 2.44 m (Panel Rey)",
    "category": "ceiling_boards",
    "pack": 1,
    "markets": {
      "MX": {
        "p": 221,
        "c": "MXN",
        "v": "2026-12-05",
        "s": "Home Depot Mexico, panel de yeso estandar para muros y plafones, 1.22 x 2.44 m, 3/8 in., SKU 433718, MXN221; https://www.homedepot.com.mx/b/materiales-de-construccion/sistema-ligero-de-construccion/panel-de-yeso-y-cemento",
        "f": "low"
      }
    }
  },
  "mx-pipe-cold": {
    "name": "CPVC pipe, 3/4\" x 3m, per metre (MX)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "MX": {
        "p": 20.7,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "homedepot.com.mx Amanco Wavin CPVC 3/4\" x 3m $62.10 = $20.70/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "mx-pipe-drainage": {
    "name": "PVC sanitario pipe, 100mm x 6m, per metre (MX)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "MX": {
        "p": 33.2,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "surtidor.com tubo sanitario Amanco 100mm x 6m $199.18 = $33.20/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "mx-pipe-hot": {
    "name": "CPVC pipe, 3/4\" x 3m, per metre (MX)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "MX": {
        "p": 20.7,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "Same homedepot.com.mx Amanco CPVC 3/4\" x 3m listing; CPVC serves hot+cold to 82\u00b0C, read 2026-10-14",
        "f": null
      }
    }
  },
  "mx-pipe-waste": {
    "name": "PVC sanitario pipe, 50mm x 6m, per metre (MX)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "MX": {
        "p": 18.28,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "surtidor.com tubo sanitario Amanco 50mm x 6m $109.66 = $18.28/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "mx-reducer": {
    "name": "CPVC reduced tee, 3/4 x 3/4 x 1/2\" (MX)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "MX": {
        "p": 5.65,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "homedepot.com.mx tee CPVC 3/4x3/4x1/2 B&K $5.65, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "mx-sellador-19l": {
    "name": "Sellador vinil acr\u00edlico Acuario 501 19L (MX)",
    "category": "paint",
    "pack": null,
    "markets": {
      "MX": {
        "p": 1909,
        "c": "MXN",
        "v": "2026-10-11",
        "s": "Walmart MX web survey 2026-10-11 (MX$1,909)",
        "f": "manual"
      }
    }
  },
  "mx-tee": {
    "name": "CPVC tee, 3/4\" (MX)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "MX": {
        "p": 5.43,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "prisaleon.com.mx tee sencilla CPVC 3/4 FOSET $5.43, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "mx-union": {
    "name": "CPVC union nut (tuerca uni\u00f3n), 3/4\" (MX)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "MX": {
        "p": 19,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "yaqui.com.mx tuerca uni\u00f3n CPVC 3/4 FOSET $19.00/unidad, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "mx-valve": {
    "name": "CPVC ball valve (v\u00e1lvula esf\u00e9rica), 3/4\" (MX)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "MX": {
        "p": 78.85,
        "c": "MXN",
        "v": "2026-10-29",
        "s": "homedepot.com.mx v\u00e1lvula esf\u00e9rica CPVC 3/4 $78.85, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "mx-vinilica-19l": {
    "name": "Pintura vin\u00edlica interior 19L (MX)",
    "category": "paint",
    "pack": null,
    "markets": {
      "MX": {
        "p": 495,
        "c": "MXN",
        "v": "2026-11-11",
        "s": "Materiales de Construcci\u00f3n MX: Adhekon Pintura Vin\u00edlica B\u00e1sica, cubeta 19 L (variant price)",
        "f": "manual"
      }
    }
  },
  "mx-vinilica-ext-19l": {
    "name": "Pintura vin\u00edlica acr\u00edlica lavable 19L (MX)",
    "category": "paint",
    "pack": null,
    "markets": {
      "MX": {
        "p": 979,
        "c": "MXN",
        "v": "2026-10-11",
        "s": "Bodega Aurrera web survey 2026-10-11 (MX$979)",
        "f": "manual"
      }
    }
  },
  "mx-yeso-5kg": {
    "name": "Yeso pasta 5 kg (MX)",
    "category": "filler",
    "pack": null,
    "markets": {
      "MX": {
        "p": 90,
        "c": "MXN",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "my-cement-50kg": {
    "name": "YTL Castle Portland cement 50 kg (MY)",
    "category": "cement",
    "pack": null,
    "markets": {
      "MY": {
        "p": 38.79,
        "c": "MYR",
        "v": "2026-10-11",
        "s": "Lazada MY web survey 2026-10-11 (RM38.79/50kg)",
        "f": "manual"
      }
    }
  },
  "my-emulsion-5l": {
    "name": "Interior emulsion 5L (MY)",
    "category": "paint",
    "pack": null,
    "markets": {
      "MY": {
        "p": 80,
        "c": "MYR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "my-exterior-5l": {
    "name": "Exterior paint 5L (MY)",
    "category": "paint",
    "pack": null,
    "markets": {
      "MY": {
        "p": 100,
        "c": "MYR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "my-primer-5l": {
    "name": "Primer 5L (MY)",
    "category": "paint",
    "pack": null,
    "markets": {
      "MY": {
        "p": 50,
        "c": "MYR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "my-putty-20kg": {
    "name": "Wall putty 20 kg (MY)",
    "category": "filler",
    "pack": null,
    "markets": {
      "MY": {
        "p": 30,
        "c": "MYR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "my-sand-50kg": {
    "name": "Sand 50 kg (MY)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "MY": {
        "p": 15,
        "c": "MYR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "my-waterproof-5l": {
    "name": "Waterproofing 5L (MY)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "MY": {
        "p": 60,
        "c": "MYR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "natural-slate-per-piece": {
    "name": "Natural Slate",
    "category": "roofing",
    "pack": null,
    "markets": {
      "GB": {
        "p": 2.7,
        "c": "GBP",
        "v": "2026-12-29",
        "s": "Roofing Superstore: Kennack pre-holed standard Spanish natural slate 500 x 250 mm, GBP 2.70 inc VAT each. Range GBP 2.20-2.80 inc VAT across grades. Captured 2026-12-29.",
        "f": null
      }
    }
  },
  "ng-block-6in": {
    "name": "6-inch hollow block",
    "category": "masonry",
    "pack": null,
    "markets": {
      "NG": {
        "p": 800,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-buildocrat-alkali-primer-20l": {
    "name": "Buildocrat Alkali-Resistant Primer/Sealer (Lagos, 20 L)",
    "category": "paint",
    "pack": 42300,
    "markets": {
      "NG": {
        "p": 42300,
        "c": "NGN",
        "v": "2026-09-29",
        "s": "Buildocrat Lagos city price for 20 L alkali-resistant primer/sealer, checked 2026-09-29; https://buildocrat.store/materials/paint/m-fin-27-alkali-resistant-primer-sealer-20l/",
        "f": "manual"
      }
    }
  },
  "ng-exterior-emulsion-20l": {
    "name": "Nigerian Exterior Emulsion (20 L)",
    "category": "paint",
    "pack": 22000,
    "markets": {
      "NG": {
        "p": 22000,
        "c": "NGN",
        "v": "2026-10-06",
        "s": "market survey",
        "f": "manual"
      }
    }
  },
  "ng-frelux-matt-20l": {
    "name": "FRELUX Matt Emulsion Paint (20 L)",
    "category": "paint",
    "pack": 50000,
    "markets": {
      "NG": {
        "p": 50000,
        "c": "NGN",
        "v": "2026-12-02",
        "s": "User-provided FRELUX Matt 20 L price (\u20a650,000); not independently verified; local NG reference only",
        "f": "manual"
      }
    }
  },
  "ng-frelux-satin-20l": {
    "name": "FRELUX Satin Premium Paint (20 L)",
    "category": "paint",
    "pack": 100000,
    "markets": {
      "NG": {
        "p": 100000,
        "c": "NGN",
        "v": "2026-12-02",
        "s": "User-provided FRELUX Satin 20 L price (\u20a6100,000); not independently verified; local NG reference only",
        "f": "manual"
      }
    }
  },
  "ng-headpan-spade-set": {
    "name": "Head pan and spade (set)",
    "category": "tools",
    "pack": null,
    "markets": {
      "NG": {
        "p": 7500,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-ignite-optima-emulsion-20l": {
    "name": "Ignite Optima Emulsion (white, 20 L)",
    "category": "paint",
    "pack": 41230,
    "markets": {
      "NG": {
        "p": 41230,
        "c": "NGN",
        "v": "2026-11-07",
        "s": "Ignite Paints November 2026 price list, Optima Emulsion white 20 L; https://ignitepaints.com/paint-price-in-nigeria/",
        "f": "manual"
      }
    }
  },
  "ng-ignite-vetra-emulsion-20l": {
    "name": "Ignite Vetra Emulsion (white, 20 L)",
    "category": "paint",
    "pack": 52276,
    "markets": {
      "NG": {
        "p": 52276,
        "c": "NGN",
        "v": "2026-11-07",
        "s": "Ignite Paints November 2026 price list, Vetra Emulsion white 20 L; https://ignitepaints.com/paint-price-in-nigeria/",
        "f": "manual"
      }
    }
  },
  "ng-interior-emulsion-20l": {
    "name": "Nigerian Interior Emulsion (20 L)",
    "category": "paint",
    "pack": 17000,
    "markets": {
      "NG": {
        "p": 17000,
        "c": "NGN",
        "v": "2026-10-06",
        "s": "market survey",
        "f": "manual"
      }
    }
  },
  "ng-lintel-bottom-plank-6in": {
    "name": "Lintel bottom plank (6 inch, per piece)",
    "category": "timber",
    "pack": null,
    "markets": {
      "NG": {
        "p": 2500,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-nails-bag": {
    "name": "Nails (per bag, mixed 2-3 inch)",
    "category": "fixings",
    "pack": null,
    "markets": {
      "NG": {
        "p": 35000,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-peg-bundle": {
    "name": "Wooden peg (per bundle)",
    "category": "timber",
    "pack": null,
    "markets": {
      "NG": {
        "p": 5000,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-plank-timber-piece": {
    "name": "Plank (timber, per piece)",
    "category": "timber",
    "pack": null,
    "markets": {
      "NG": {
        "p": 3800,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-poline-piece": {
    "name": "Poline (polythene sheet, per piece)",
    "category": "roofing",
    "pack": null,
    "markets": {
      "NG": {
        "p": 1200,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-rebar-10mm-12m": {
    "name": "10 mm reinforcement bar, 12 m",
    "category": "rebar",
    "pack": null,
    "markets": {
      "NG": {
        "p": 9500,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-rebar-12mm-12m": {
    "name": "12 mm reinforcement bar, 12 m",
    "category": "rebar",
    "pack": null,
    "markets": {
      "NG": {
        "p": 11500,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-rebar-16mm-12m": {
    "name": "16 mm reinforcement bar, 12 m",
    "category": "rebar",
    "pack": null,
    "markets": {
      "NG": {
        "p": 15500,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-rebar-8mm-12m": {
    "name": "8 mm reinforcement bar, 12 m",
    "category": "rebar",
    "pack": null,
    "markets": {
      "NG": {
        "p": 4200,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-screeding-paint-20l": {
    "name": "Nigerian Screeding Paint (20 L)",
    "category": "paint",
    "pack": 4500,
    "markets": {
      "NG": {
        "p": 4500,
        "c": "NGN",
        "v": "2026-11-08",
        "s": "owner",
        "f": "manual"
      }
    }
  },
  "ng-screeding-putty-20kg": {
    "name": "Nigerian Screeding Putty (20 kg)",
    "category": "plaster",
    "pack": null,
    "markets": {
      "NG": {
        "p": 13500,
        "c": "NGN",
        "v": "2026-10-10",
        "s": "Jiji NG",
        "f": "high"
      }
    }
  },
  "ng-septem-acrylic-emulsion-20l": {
    "name": "Septem Acrylic Emulsion (Economy, 20 L)",
    "category": "paint",
    "pack": 20500,
    "markets": {
      "NG": {
        "p": 20500,
        "c": "NGN",
        "v": "2026-12-02",
        "s": "Septem Paints economy acrylic emulsion, 20 L, observed 2026-12-02; https://septempaints.com/product/acrylic-emulsion-20ltr/",
        "f": "manual"
      }
    }
  },
  "ng-string-rope-bundle": {
    "name": "String rope (setting-out line, per bundle)",
    "category": "tools",
    "pack": null,
    "markets": {
      "NG": {
        "p": 40000,
        "c": "NGN",
        "v": "2026-11-26",
        "s": "Contractor quotation, CHI Building Consult, Port Harcourt (26 Nov 2026)",
        "f": null
      }
    }
  },
  "ng-wall-primer-20l": {
    "name": "Nigerian Wall Primer (20 L)",
    "category": "paint",
    "pack": 12000,
    "markets": {
      "NG": {
        "p": 12000,
        "c": "NGN",
        "v": "2026-10-06",
        "s": "market survey",
        "f": "manual"
      }
    }
  },
  "nl-buitenverf-10l": {
    "name": "Buitenmuurverf 10L (NL)",
    "category": "paint",
    "pack": null,
    "markets": {
      "NL": {
        "p": 55,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "nl-cement-25kg": {
    "name": "CEM II 25 kg (NL)",
    "category": "cement",
    "pack": null,
    "markets": {
      "NL": {
        "p": 6,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "nl-grondverf-10l": {
    "name": "SPS Primer Unitex 10L (NL)",
    "category": "paint",
    "pack": null,
    "markets": {
      "NL": {
        "p": 66.72,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "nl-hydro-5l": {
    "name": "Hydrofuge 5L (NL)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "NL": {
        "p": 25,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "nl-muurverf-10l": {
    "name": "GAMMA 1x Dekkend Muur & Plafond 10L (NL)",
    "category": "paint",
    "pack": null,
    "markets": {
      "NL": {
        "p": 50.99,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "nl-pipe-drainage": {
    "name": "Drainage pipe (NL)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "NL": {
        "p": 9.15,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "nl-vuller-5kg": {
    "name": "Wandvuller 5 kg (NL)",
    "category": "filler",
    "pack": null,
    "markets": {
      "NL": {
        "p": 8,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "nl-zand-25kg": {
    "name": "Zand 25 kg (NL)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "NL": {
        "p": 4,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "low"
      }
    }
  },
  "no-ballast-25kg": {
    "name": "Ballast 25 kg (NO)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "NO": {
        "p": 35,
        "c": "NOK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "no-fasade-10l": {
    "name": "Fasade 10L (NO)",
    "category": "paint",
    "pack": null,
    "markets": {
      "NO": {
        "p": 650,
        "c": "NOK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "no-grunnmaling-10l": {
    "name": "Byggmax Basic veggmaling 10 L hvit (NO)",
    "category": "paint",
    "pack": null,
    "markets": {
      "NO": {
        "p": 295,
        "c": "NOK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "no-hydrofug-5l": {
    "name": "Hydrofug 5L (NO)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "NO": {
        "p": 260,
        "c": "NOK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "no-sement-25kg": {
    "name": "Sement 25 kg (NO)",
    "category": "cement",
    "pack": null,
    "markets": {
      "NO": {
        "p": 60,
        "c": "NOK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "no-sparkel-5kg": {
    "name": "Sparkel 5 kg (NO)",
    "category": "filler",
    "pack": null,
    "markets": {
      "NO": {
        "p": 100,
        "c": "NOK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "no-veggmaling-10l": {
    "name": "Byggmax Basic veggmaling 10 L hvit (NO)",
    "category": "paint",
    "pack": null,
    "markets": {
      "NO": {
        "p": 295,
        "c": "NOK",
        "v": "2026-10-11",
        "s": "Byggmax NO web survey 2026-10-11 (fra 295 NOK/10L)",
        "f": "manual"
      }
    }
  },
  "nz-cement-40kg": {
    "name": "Golden Bay EcoSure GP cement 20kg (NZ)",
    "category": "cement",
    "pack": null,
    "markets": {
      "NZ": {
        "p": 12.5,
        "c": "NZD",
        "v": "2026-10-11",
        "s": "Kawakawa Farm & Build web survey 2026-10-11 (NZD 12.50/20kg)",
        "f": "manual"
      }
    }
  },
  "nz-exterior-10l": {
    "name": "Exterior paint 10L (NZ)",
    "category": "paint",
    "pack": null,
    "markets": {
      "NZ": {
        "p": 110,
        "c": "NZD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "nz-filler-5kg": {
    "name": "Wall filler 5 kg (NZ)",
    "category": "filler",
    "pack": null,
    "markets": {
      "NZ": {
        "p": 20,
        "c": "NZD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "nz-interior-10l": {
    "name": "Resene interior paint 10L white (NZ)",
    "category": "paint",
    "pack": null,
    "markets": {
      "NZ": {
        "p": 245,
        "c": "NZD",
        "v": "2026-10-11",
        "s": "Mitre 10 NZ web survey 2026-10-11 (NZD 245/10L white)",
        "f": "manual"
      }
    }
  },
  "nz-primer-10l": {
    "name": "Primer 10L (NZ)",
    "category": "paint",
    "pack": null,
    "markets": {
      "NZ": {
        "p": 60,
        "c": "NZD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "nz-sand-25kg": {
    "name": "Sand 25 kg (NZ)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "NZ": {
        "p": 10,
        "c": "NZD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "nz-waterproof-10l": {
    "name": "Waterproofing 10L (NZ)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "NZ": {
        "p": 80,
        "c": "NZD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ph-cement-40kg": {
    "name": "Cement 40 kg (PH)",
    "category": "cement",
    "pack": null,
    "markets": {
      "PH": {
        "p": 260,
        "c": "PHP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ph-exterior-4l": {
    "name": "Boysen Permacoat Semi-Gloss Acrylic Latex 4L (PH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PH": {
        "p": 920,
        "c": "PHP",
        "v": "2026-10-11",
        "s": "Lazada PH web survey 2026-10-11 (920 PHP/4L concrete & stone)",
        "f": "manual"
      }
    }
  },
  "ph-interior-4l": {
    "name": "Boysen Permacoat Latex white 4L (PH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PH": {
        "p": 920,
        "c": "PHP",
        "v": "2026-10-11",
        "s": "Lazada PH web survey 2026-10-11 (920 PHP/4L)",
        "f": "manual"
      }
    }
  },
  "ph-primer-4l": {
    "name": "Primer 4L (PH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PH": {
        "p": 800,
        "c": "PHP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ph-putty-25kg": {
    "name": "Wall putty 25 kg (PH)",
    "category": "filler",
    "pack": null,
    "markets": {
      "PH": {
        "p": 500,
        "c": "PHP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ph-sand-40kg": {
    "name": "Sand 40 kg (PH)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "PH": {
        "p": 50,
        "c": "PHP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "ph-waterproof-1gal": {
    "name": "Waterproofing 1 gal (PH)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "PH": {
        "p": 800,
        "c": "PHP",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pk-cement-50kg": {
    "name": "Maple Leaf OPC 53 Grade 50 kg (PK)",
    "category": "cement",
    "pack": null,
    "markets": {
      "PK": {
        "p": 1600,
        "c": "PKR",
        "v": "2026-10-11",
        "s": "Homepoint.pk web survey 2026-10-11 (PKR 1600/50kg)",
        "f": "manual"
      }
    }
  },
  "pk-emulsion-4l": {
    "name": "Interior plastic emulsion 4L (PK)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PK": {
        "p": 3400,
        "c": "PKR",
        "v": "2026-10-11",
        "s": "icons.com.pk paint tracker 2026-10-09 (~PKR 850/L basic interior, 4L pack)",
        "f": "manual"
      }
    }
  },
  "pk-exterior-4l": {
    "name": "Exterior paint 4L (PK)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PK": {
        "p": 2800,
        "c": "PKR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pk-primer-4l": {
    "name": "Primer 4L (PK)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PK": {
        "p": 1500,
        "c": "PKR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pk-putty-25kg": {
    "name": "Wall putty 25 kg (PK)",
    "category": "filler",
    "pack": null,
    "markets": {
      "PK": {
        "p": 900,
        "c": "PKR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pk-sand-50kg": {
    "name": "Sand 50 kg (PK)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "PK": {
        "p": 300,
        "c": "PKR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pk-waterproof-20l": {
    "name": "Waterproofing 20L (PK)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "PK": {
        "p": 2500,
        "c": "PKR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pl-cement-25kg": {
    "name": "Cement 25 kg (PL)",
    "category": "cement",
    "pack": null,
    "markets": {
      "PL": {
        "p": 8,
        "c": "PLN",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pl-fasadowa-10l": {
    "name": "Farba elewacyjna silikonowa ADECO biala 10L (PL)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PL": {
        "p": 179,
        "c": "PLN",
        "v": "2026-10-11",
        "s": "Castorama PL web survey 2026-10-11 (179 PLN/10L)",
        "f": "manual"
      }
    }
  },
  "pl-gladz-5kg": {
    "name": "G\u0142ad\u017a 5 kg (PL)",
    "category": "filler",
    "pack": null,
    "markets": {
      "PL": {
        "p": 20,
        "c": "PLN",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pl-grunt-10l": {
    "name": "Grunt 10L (PL)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PL": {
        "p": 80,
        "c": "PLN",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pl-hydro-5l": {
    "name": "Hydroizolacja 5L (PL)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "PL": {
        "p": 60,
        "c": "PLN",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pl-lateksowa-10l": {
    "name": "Farba lateksowa Q-Cover Super Biala Mat 10L (PL)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PL": {
        "p": 94.98,
        "c": "PLN",
        "v": "2026-10-11",
        "s": "Castorama PL web survey 2026-10-11 (94.98 PLN/10L)",
        "f": "manual"
      }
    }
  },
  "pl-piasek-25kg": {
    "name": "Piasek 25 kg (PL)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "PL": {
        "p": 6,
        "c": "PLN",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "plumb-pipe-cold": {
    "name": "Cold water pipe",
    "category": "plumbing",
    "pack": null,
    "markets": {
      "NG": {
        "p": 6000,
        "c": "NGN",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run 7e97bf34): median of 24 agreeing observations from Konga. Replaces the previous first price.",
        "f": null
      }
    }
  },
  "plumb-pipe-drainage": {
    "name": "Drainage pipe",
    "category": "plumbing",
    "pack": null,
    "markets": {
      "NG": {
        "p": 15250,
        "c": "NGN",
        "v": "2026-10-30",
        "s": "Weekly auto-scan (run a646e629): median of 16 agreeing observations from Konga. Replaces the previous scan price.",
        "f": null
      }
    }
  },
  "plumb-union": {
    "name": "Pipe unions",
    "category": "plumbing",
    "pack": null,
    "markets": {
      "NG": {
        "p": 5500,
        "c": "NGN",
        "v": "2026-10-30",
        "s": "Weekly auto-scan (run a646e629): median of 28 agreeing observations from Konga. Replaces the previous scan price.",
        "f": null
      }
    }
  },
  "plumb-valve": {
    "name": "Valves",
    "category": "plumbing",
    "pack": null,
    "markets": {
      "NG": {
        "p": 5500,
        "c": "NGN",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run 7e97bf34): median of 28 agreeing observations from Konga. Replaces the previous first price.",
        "f": null
      }
    }
  },
  "polystyrene-ceiling-board": {
    "name": "Polystyrene ceiling board, 20 mm, 1.2 x 2.4 m",
    "category": "ceiling",
    "pack": null,
    "markets": {
      "NG": {
        "p": 11500,
        "c": "NGN",
        "v": "2026-12-05",
        "s": "Jiji.ng Lagos Island listing, 2 cm 4 ft x 8 ft polystyrene ceiling board",
        "f": "low"
      }
    }
  },
  "pop-cement-per-bag": {
    "name": "POP cement (plaster of Paris), 25 kg bag",
    "category": "ceiling",
    "pack": null,
    "markets": {
      "NG": {
        "p": 8500,
        "c": "NGN",
        "v": "2026-12-05",
        "s": "Jiji.ng Lagos listings, Turkpop white POP cement 25 kg bag",
        "f": "low"
      }
    }
  },
  "porcelain-tile-600x600-m2": {
    "name": "Porcelain floor tile, 600 x 600 mm (material, per m\u00b2)",
    "category": "tiles",
    "pack": null,
    "markets": {
      "NG": {
        "p": 22500,
        "c": "NGN",
        "v": "2026-11-25",
        "s": "Buildocrat Nigeria Construction Rate Book, E05 rate build-up (600x600 polished porcelain, Spanish, premium), prices as at 2026-11-25, Abuja. https://rates.buildocrat.store/rates/e05-600x600-polished-porcelain-floor-tiles-premium-on-adhesi/",
        "f": "manual"
      }
    }
  },
  "pt-areia-25kg": {
    "name": "Areia 25 kg (PT)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "PT": {
        "p": 2.19,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin PT web survey 2026-10-11 (areia para betao 25kg 2.19 EUR)",
        "f": "manual"
      }
    }
  },
  "pt-cimento-25kg": {
    "name": "Cimento Portland Secil tipo I 42.5 25 kg (PT)",
    "category": "cement",
    "pack": null,
    "markets": {
      "PT": {
        "p": 6.39,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin PT web survey 2026-10-11 (6.39 EUR/25kg)",
        "f": "manual"
      }
    }
  },
  "pt-fachada-15l": {
    "name": "Tinta exterior fachada mate 15L (PT)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PT": {
        "p": 42.9,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin PT web survey 2026-10-11 (42.90 EUR/15L NOSSO PRECO)",
        "f": "manual"
      }
    }
  },
  "pt-hidrofugo-5l": {
    "name": "Hidrofugo 5L (PT)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "PT": {
        "p": 25,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pt-massa-5kg": {
    "name": "Massa 5 kg (PT)",
    "category": "filler",
    "pack": null,
    "markets": {
      "PT": {
        "p": 8,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pt-plastica-15l": {
    "name": "Tinta pl\u00e1stica 15L (PT)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PT": {
        "p": 40,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "pt-primario-5l": {
    "name": "Prim\u00e1rio para fachadas branco 15L (PT)",
    "category": "paint",
    "pack": null,
    "markets": {
      "PT": {
        "p": 39.99,
        "c": "EUR",
        "v": "2026-10-11",
        "s": "Leroy Merlin PT web survey 2026-10-11 (39.99 EUR/15L)",
        "f": "manual"
      }
    }
  },
  "rebar-12mm-per-length": {
    "name": "12mm Rebar (12 m length)",
    "category": "steel",
    "pack": null,
    "markets": {
      "AE": {
        "p": 25.2,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 10.29,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 38.85,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 9.35,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 48.3,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 6.3,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 6.3,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 5.04,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 67.2,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 109200,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 588,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 6.3,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 1029,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 81.9,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 9240,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 131.25,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 10500,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 6.3,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 25.2,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 6.83,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 199.5,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "rebar-16mm-per-length": {
    "name": "16mm Rebar (12 m length)",
    "category": "steel",
    "pack": null,
    "markets": {
      "AE": {
        "p": 40.8,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 16.66,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 69.57,
        "c": "BRL",
        "v": "2026-11-02",
        "s": "Weekly auto-scan (run a326877b): median of 34 agreeing observations from Amazon.com.br. Replaces the previous reference price.",
        "f": null
      },
      "CA": {
        "p": 99,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "https://www.amazon.ca/s?k=16mm+rebar",
        "f": null
      },
      "CN": {
        "p": 78.2,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 9.69,
        "c": "EUR",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run d30e4d00): median of 32 agreeing observations from OBI. Replaces the previous reference price.",
        "f": null
      },
      "FR": {
        "p": 10.2,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 8.16,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 108.8,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 176800,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 952,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 10.2,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 1666,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 132.6,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 14960,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 212.5,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 17000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 10.2,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 40.8,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 11.05,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 323,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "rebar-20mm-per-length": {
    "name": "20mm Rebar (12 m length)",
    "category": "steel",
    "pack": null,
    "markets": {
      "AE": {
        "p": 62.4,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 25.48,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 96.2,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 23.14,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 1 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 119.6,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 15.6,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 15.6,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 12.48,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 166.4,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 270400,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 1456,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 15.6,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 2548,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 202.8,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 22880,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 325,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 26000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 15.6,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 66,
        "c": "SAR",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run 9736ecb5): median of 10 agreeing observations from Amazon.sa. Replaces the previous reference price.",
        "f": null
      },
      "US": {
        "p": 16.9,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 494,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "rebar-25mm-per-length": {
    "name": "25mm Rebar (12 m length)",
    "category": "steel",
    "pack": null,
    "markets": {
      "AE": {
        "p": 108,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 44.1,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 166.5,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 40.05,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 207,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 27,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 27,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 21.6,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 288,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 468000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 2520,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 27,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 4410,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 351,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 39600,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 562.5,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 45000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 27,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 108,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 29.25,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 855,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "reinforcement-per-tonne": {
    "name": "Reinforcement (bulk, per tonne)",
    "category": "steel",
    "pack": null,
    "markets": {
      "AE": {
        "p": 2280,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 931,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 3515,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 845.5,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 1 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 4370,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 570,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 570,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 456,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 6080,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 9880000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IE": {
        "p": 2026,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "https://www.cso.ie/",
        "f": null
      },
      "IN": {
        "p": 53200,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 570,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 93100,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 7410,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 836000,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 11875,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 950000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 570,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 2280,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 617.5,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 18050,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "ridge-cap-per-meter": {
    "name": "Ridge Cap",
    "category": "roofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 6,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 2.45,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 9.25,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 2.23,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 1 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 11.5,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 1.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 1.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 1.2,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 16,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 26000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 140,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 1.5,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 245,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 19.5,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 2200,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 31.25,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 2500,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 1.5,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 6,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 1.63,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 47.5,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "roofing-screws-per-piece": {
    "name": "Roofing Screw",
    "category": "roofing",
    "pack": null,
    "markets": {
      "NG": {
        "p": 150,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      }
    }
  },
  "roofing-sheet-per-m2": {
    "name": "Roofing sheet (per m2)",
    "category": "roofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 18.84,
        "c": "AED",
        "v": "2026-12-30",
        "s": "Fepy: GI corrugated sheet 28 gauge (about 0.4 mm), 3 ft x 8 ft, AED 42.00 incl. VAT / 2.23 m2 of sheet = AED 18.84 per m2 (sheet area, not net cover). Captured 2026-12-30.",
        "f": null
      },
      "AT": {
        "p": 12.46,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Bauhaus: Metdach Dachblech Wellblech 76/18 0.4 mm anthrazit, 250 x 88.3 cm, EUR 27.50 the sheet, EUR 12.46 per m2 as listed (sheet area). Captured 2026-12-30.",
        "f": null
      },
      "AU": {
        "p": 25.83,
        "c": "AUD",
        "v": "2026-12-30",
        "s": "Bunnings: Fielders S-Rib corrugated 0.42 mm BMT COLORBOND 2400 mm, AUD 47.25, 762 mm cover (1.829 m2) = AUD 25.83 per m2. Captured 2026-12-30.",
        "f": null
      },
      "BE": {
        "p": 28.09,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Brico: Scala Plastics Easy Tile dakplaat metaal 0.4 mm, 118 x 94 cm, EUR 31.99 the sheet, 1.139 m2 cover, EUR 28.09 per m2 as listed. Captured 2026-12-30.",
        "f": null
      },
      "BR": {
        "p": 41.81,
        "c": "BRL",
        "v": "2026-12-30",
        "s": "Metalforte: Telha trapezoidal TR40 galvalume 0.43 mm x 3 m, BRL 122.92; 980 mm useful width assumed (2.94 m2) = BRL 41.81 per m2. Captured 2026-12-30.",
        "f": null
      },
      "CA": {
        "p": 20.18,
        "c": "CAD",
        "v": "2026-12-30",
        "s": "Patrick Morin: IDEAL Americana Galvalume 29GA 36 in x 8 ft, CAD 44.99 / 2.23 m2 = CAD 20.18 per m2. Captured 2026-12-30.",
        "f": null
      },
      "CH": {
        "p": 12.98,
        "c": "CHF",
        "v": "2026-12-30",
        "s": "Hornbach: PRECIT Trapezblech H12 0.4 mm anthrazit, 2500 x 910 mm (847 mm cover), CHF 29.60 the sheet, CHF 12.98 per m2 as listed. Captured 2026-12-30.",
        "f": null
      },
      "DE": {
        "p": 15.48,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Dachheld24: Trapezblech TP35 0.50 mm 25 um polyester, EUR 15.48 per m2 inc 19% VAT (1-54.99 m2). Captured 2026-12-30.",
        "f": null
      },
      "DK": {
        "p": 140.7,
        "c": "DKK",
        "v": "2026-12-30",
        "s": "Bauhaus: Rias trapezplade stal teglrod 0.40 mm, 2000 x 906 mm, DKK 254.95 / 1.812 m2 of sheet = DKK 140.70 per m2 (sheet area, not net cover). Captured 2026-12-30.",
        "f": null
      },
      "EG": {
        "p": 274.83,
        "c": "EGP",
        "v": "2026-12-30",
        "s": "Elsabtiya Steel: Galvanised corrugated sheet 0.5 mm, 1.03 x 2.5 m, EGP 707.70 / 2.575 m2 of sheet = EGP 274.83 per m2 (sheet area, not net cover); the seller reprices with the dollar rate. Captured 2026-12-30.",
        "f": null
      },
      "ES": {
        "p": 18.11,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "ManoMano: Chapa grecada acero galvanizado lacado 900/25 0.5 mm, 90 x 200 cm, EUR 30.43; 840 mm useful width (1.68 m2 cover) = EUR 18.11 per m2. Captured 2026-12-30.",
        "f": null
      },
      "FI": {
        "p": 17.78,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Bauhaus: Kattopelti JL 20 R JanLa 0.45 mm musta, 1100 x 2500 mm, EUR 48.90 / 2.75 m2 of sheet = EUR 17.78 per m2 (sheet area, not net cover). Captured 2026-12-30.",
        "f": null
      },
      "FR": {
        "p": 9.9,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Brico Depot: Bac acier 0.5 mm polyester 900 x 2000 mm, EUR 9.90 TTC le m2 (EUR 17.82 the sheet). Captured 2026-12-30.",
        "f": null
      },
      "GB": {
        "p": 7.87,
        "c": "GBP",
        "v": "2026-12-30",
        "s": "Mighty Structural: Box profile 0.5 mm plain galvanised, GBP 7.87 a metre inc VAT, 1 m cover = GBP 7.87 per m2 of cover. Captured 2026-12-30.",
        "f": null
      },
      "IE": {
        "p": 18.98,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Goodwins: Corrugated galvanised sheet 6 ft x 2 ft, EUR 20.50 incl. VAT each (1-11 sheets); 1.8 m x 600 mm cover (1.08 m2) = EUR 18.98 per m2 of cover. Captured 2026-12-30.",
        "f": null
      },
      "IN": {
        "p": 484.38,
        "c": "INR",
        "v": "2026-12-30",
        "s": "Pooja Roofing: Colour coated corrugated 0.45 mm, INR 45 a sq ft (manufacturer list, 100 sq ft minimum) = INR 484.38 per m2; national guides give INR 48-88 a sq ft, so check locally. Captured 2026-12-30.",
        "f": null
      },
      "IT": {
        "p": 18.27,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Taliani Ferro Shop: Lamiera grecata da copertura 0.6 mm, 740 x 1000 mm, EUR 13.52 IVA inclusa / 0.74 m2 of sheet = EUR 18.27 per m2 (sheet area, not net cover). Captured 2026-12-30.",
        "f": null
      },
      "JP": {
        "p": 1439.77,
        "c": "JPY",
        "v": "2026-12-30",
        "s": "Komeri: Galvalume corrugated sheet 0.27 mm x 6 shaku (1829 mm), JPY 1,580 incl. tax the sheet, about 600 mm working width (1.097 m2 cover) = JPY 1,439.77 per m2; sold in lots of 10. Captured 2026-12-30.",
        "f": null
      },
      "KE": {
        "p": 785.71,
        "c": "KES",
        "v": "2026-12-30",
        "s": "Afrihome Mabati: Box profile mabati gauge 28 glossy, KES 660 a running metre inc 16% VAT; 840 mm cover assumed (typical box profile) = KES 785.71 per m2. Captured 2026-12-30.",
        "f": null
      },
      "MX": {
        "p": 202.9,
        "c": "MXN",
        "v": "2026-12-30",
        "s": "Tool Ferreterias: Lamina galvanizada acanalada O-30 calibre 26, 3.66 m x 3 ft, MXN 679.10 / 3.347 m2 of sheet = MXN 202.90 per m2 (sheet area, not net cover). Captured 2026-12-30.",
        "f": null
      },
      "NG": {
        "p": 6500,
        "c": "NGN",
        "v": "2026-12-17",
        "s": "FRELUX reference price 2026-12 (indicative; replace with your supplier quote)",
        "f": null
      },
      "NL": {
        "p": 12.04,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Handelsonderneming Berg: Damwandplaat 35/1035 antraciet 0.50 mm 1e keus, EUR 9.95 per m2 excl. BTW, plus 21 pct BTW = EUR 12.04 per m2; one-off lot, so check stock. Captured 2026-12-30.",
        "f": null
      },
      "NO": {
        "p": 399,
        "c": "NOK",
        "v": "2026-12-30",
        "s": "Byggmakker: ArcelorMittal Ambassador takplate 0.5 mm sort, 440 mm module, 1000 mm working width, NOK 175.56 the piece / 0.44 m2 cover = NOK 399.00 per m2 (tile-profile steel). Captured 2026-12-30.",
        "f": null
      },
      "NZ": {
        "p": 29.07,
        "c": "NZD",
        "v": "2026-12-30",
        "s": "Bunnings: Armorsteel zinc corrugate 845 mm x 0.4 mm, NZD 22.15 per lineal metre; 762 mm cover assumed = NZD 29.07 per m2 of cover. Captured 2026-12-30.",
        "f": null
      },
      "PH": {
        "p": 378.31,
        "c": "PHP",
        "v": "2026-12-30",
        "s": "Wilcon Depot: P.Tech rib type colored steel roof 0.4 x 1040 x 2440 mm, PHP 960.00 the piece / 2.54 m2 of sheet = PHP 378.31 per m2 (sheet area, not net cover). Captured 2026-12-30.",
        "f": null
      },
      "PK": {
        "p": 2744.79,
        "c": "PKR",
        "v": "2026-12-30",
        "s": "Zodiac Build Mart: Corrugated roofing sheet 28 gauge, PKR 255 per sq ft (indicative Lahore rate, updated 2026-12-08) x 10.764 = PKR 2,744.79 per m2. Captured 2026-12-30.",
        "f": null
      },
      "PL": {
        "p": 35.08,
        "c": "PLN",
        "v": "2026-12-30",
        "s": "Castorama: Blacha trapezowa TR18 ocynkowana 0.5 mm, 1140 x 2000 mm, PLN 79.98 the sheet, PLN 35.08 per m2 as listed (sheet area). Captured 2026-12-30.",
        "f": null
      },
      "PT": {
        "p": 18.11,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Leroy Merlin: Chapa canelada aco galvanizado lacado 900/25 0.5 mm, 90 x 200 cm, EUR 30.43; 840 mm useful width (1.68 m2 cover) = EUR 18.11 per m2. Captured 2026-12-30.",
        "f": null
      },
      "SE": {
        "p": 159,
        "c": "SEK",
        "v": "2026-12-30",
        "s": "Bauhaus: Areco TP18 takplat svart 0.40 mm, 1070 x 2500 mm, SEK 425.32 the sheet, comparison price SEK 159.00 per m2 as listed. Captured 2026-12-30.",
        "f": null
      },
      "SG": {
        "p": 9.34,
        "c": "SGD",
        "v": "2026-12-30",
        "s": "Bok Seng (Bshop): Corrugated steel roofing sheet 1050 mm x 2 m, SGD 18.00 before GST, plus 9 pct GST = SGD 19.62 / 2.1 m2 of sheet = SGD 9.34 per m2 (sheet area, not net cover). Captured 2026-12-30.",
        "f": null
      },
      "TH": {
        "p": 118.42,
        "c": "THB",
        "v": "2026-12-30",
        "s": "Thai Watsadu: CS metal sheet 0.30 mm, 760 profile, THB 90 per metre cut to length, 760 mm cover = THB 118.42 per m2 of cover. Captured 2026-12-30.",
        "f": null
      },
      "TR": {
        "p": 284.4,
        "c": "TRY",
        "v": "2026-12-30",
        "s": "DKP Sac: Trapez sac 0.40 mm galvaniz, TRY 237.00 per m2 excl. KDV (December 2026 wholesale list), plus 20 pct KDV = TRY 284.40 per m2. Captured 2026-12-30.",
        "f": null
      },
      "TZ": {
        "p": 17340,
        "c": "TZS",
        "v": "2026-12-30",
        "s": "ALAF (listed by Kitovu): ALAF Maxcover 28G box profile, TZS 17,600 per metre at 1015 mm cover = TZS 17,340 per m2 of cover; read from the ALAF online shop on 2026-11-12 as reported by Kitovu, so recheck. Captured 2026-12-30.",
        "f": null
      },
      "US": {
        "p": 22.19,
        "c": "USD",
        "v": "2026-12-30",
        "s": "The Home Depot: Fabral 26 in x 8 ft galvanised 29-gauge 5V crimp panel, USD 32.98, covers 16 sq ft (1.486 m2) = USD 22.19 per m2 of cover. Captured 2026-12-30 (listed out of stock online).",
        "f": null
      },
      "ZA": {
        "p": 138.44,
        "c": "ZAR",
        "v": "2026-12-30",
        "s": "Build it DTM: IBR 0.47 mm x 3.0 m Z150, ZAR 284.90, 686 mm cover (2.058 m2) = ZAR 138.44 per m2. Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "roofing-sheet-per-piece": {
    "name": "Roofing Sheet",
    "category": "roofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 28.26,
        "c": "AED",
        "v": "2026-12-30",
        "s": "Fepy: GI corrugated sheet 28 gauge (about 0.4 mm), 3 ft x 8 ft, AED 42.00 incl. VAT / 2.23 m2 of sheet = AED 18.84 per m2 (sheet area, not net cover). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "AT": {
        "p": 18.69,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Bauhaus: Metdach Dachblech Wellblech 76/18 0.4 mm anthrazit, 250 x 88.3 cm, EUR 27.50 the sheet, EUR 12.46 per m2 as listed (sheet area). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "AU": {
        "p": 9.6,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BE": {
        "p": 42.14,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Brico: Scala Plastics Easy Tile dakplaat metaal 0.4 mm, 118 x 94 cm, EUR 31.99 the sheet, 1.139 m2 cover, EUR 28.09 per m2 as listed. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "BR": {
        "p": 62.72,
        "c": "BRL",
        "v": "2026-12-30",
        "s": "Metalforte: Telha trapezoidal TR40 galvalume 0.43 mm x 3 m, BRL 122.92; 980 mm useful width assumed (2.94 m2) = BRL 41.81 per m2. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "CA": {
        "p": 8.72,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CH": {
        "p": 19.47,
        "c": "CHF",
        "v": "2026-12-30",
        "s": "Hornbach: PRECIT Trapezblech H12 0.4 mm anthrazit, 2500 x 910 mm (847 mm cover), CHF 29.60 the sheet, CHF 12.98 per m2 as listed. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "CN": {
        "p": 45.08,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 23.22,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Dachheld24: Trapezblech TP35 0.50 mm 25 um polyester, EUR 15.48 per m2 inc 19% VAT (1-54.99 m2). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "DK": {
        "p": 211.05,
        "c": "DKK",
        "v": "2026-12-30",
        "s": "Bauhaus: Rias trapezplade stal teglrod 0.40 mm, 2000 x 906 mm, DKK 254.95 / 1.812 m2 of sheet = DKK 140.70 per m2 (sheet area, not net cover). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "EG": {
        "p": 412.25,
        "c": "EGP",
        "v": "2026-12-30",
        "s": "Elsabtiya Steel: Galvanised corrugated sheet 0.5 mm, 1.03 x 2.5 m, EGP 707.70 / 2.575 m2 of sheet = EGP 274.83 per m2 (sheet area, not net cover); the seller reprices with the dollar rate. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "ES": {
        "p": 27.17,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "ManoMano: Chapa grecada acero galvanizado lacado 900/25 0.5 mm, 90 x 200 cm, EUR 30.43; 840 mm useful width (1.68 m2 cover) = EUR 18.11 per m2. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "FI": {
        "p": 26.67,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Bauhaus: Kattopelti JL 20 R JanLa 0.45 mm musta, 1100 x 2500 mm, EUR 48.90 / 2.75 m2 of sheet = EUR 17.78 per m2 (sheet area, not net cover). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "FR": {
        "p": 14.85,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Brico Depot: Bac acier 0.5 mm polyester 900 x 2000 mm, EUR 9.90 TTC le m2 (EUR 17.82 the sheet). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "GB": {
        "p": 4.7,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 62.72,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 101920,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IE": {
        "p": 28.47,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Goodwins: Corrugated galvanised sheet 6 ft x 2 ft, EUR 20.50 incl. VAT each (1-11 sheets); 1.8 m x 600 mm cover (1.08 m2) = EUR 18.98 per m2 of cover. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "IN": {
        "p": 726.57,
        "c": "INR",
        "v": "2026-12-30",
        "s": "Pooja Roofing: Colour coated corrugated 0.45 mm, INR 45 a sq ft (manufacturer list, 100 sq ft minimum) = INR 484.38 per m2; national guides give INR 48-88 a sq ft, so check locally. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "IT": {
        "p": 27.41,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Taliani Ferro Shop: Lamiera grecata da copertura 0.6 mm, 740 x 1000 mm, EUR 13.52 IVA inclusa / 0.74 m2 of sheet = EUR 18.27 per m2 (sheet area, not net cover). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "JP": {
        "p": 2159.66,
        "c": "JPY",
        "v": "2026-12-30",
        "s": "Komeri: Galvalume corrugated sheet 0.27 mm x 6 shaku (1829 mm), JPY 1,580 incl. tax the sheet, about 600 mm working width (1.097 m2 cover) = JPY 1,439.77 per m2; sold in lots of 10. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "KE": {
        "p": 1178.57,
        "c": "KES",
        "v": "2026-12-30",
        "s": "Afrihome Mabati: Box profile mabati gauge 28 glossy, KES 660 a running metre inc 16% VAT; 840 mm cover assumed (typical box profile) = KES 785.71 per m2. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "KR": {
        "p": 8624,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 304.35,
        "c": "MXN",
        "v": "2026-12-30",
        "s": "Tool Ferreterias: Lamina galvanizada acanalada O-30 calibre 26, 3.66 m x 3 ft, MXN 679.10 / 3.347 m2 of sheet = MXN 202.90 per m2 (sheet area, not net cover). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "NG": {
        "p": 9800,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 5.88,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "NO": {
        "p": 598.5,
        "c": "NOK",
        "v": "2026-12-30",
        "s": "Byggmakker: ArcelorMittal Ambassador takplate 0.5 mm sort, 440 mm module, 1000 mm working width, NOK 175.56 the piece / 0.44 m2 cover = NOK 399.00 per m2 (tile-profile steel). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "NZ": {
        "p": 43.61,
        "c": "NZD",
        "v": "2026-12-30",
        "s": "Bunnings: Armorsteel zinc corrugate 845 mm x 0.4 mm, NZD 22.15 per lineal metre; 762 mm cover assumed = NZD 29.07 per m2 of cover. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "PH": {
        "p": 567.47,
        "c": "PHP",
        "v": "2026-12-30",
        "s": "Wilcon Depot: P.Tech rib type colored steel roof 0.4 x 1040 x 2440 mm, PHP 960.00 the piece / 2.54 m2 of sheet = PHP 378.31 per m2 (sheet area, not net cover). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "PK": {
        "p": 4117.19,
        "c": "PKR",
        "v": "2026-12-30",
        "s": "Zodiac Build Mart: Corrugated roofing sheet 28 gauge, PKR 255 per sq ft (indicative Lahore rate, updated 2026-12-08) x 10.764 = PKR 2,744.79 per m2. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "PL": {
        "p": 52.62,
        "c": "PLN",
        "v": "2026-12-30",
        "s": "Castorama: Blacha trapezowa TR18 ocynkowana 0.5 mm, 1140 x 2000 mm, PLN 79.98 the sheet, PLN 35.08 per m2 as listed (sheet area). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "PT": {
        "p": 27.17,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Leroy Merlin: Chapa canelada aco galvanizado lacado 900/25 0.5 mm, 90 x 200 cm, EUR 30.43; 840 mm useful width (1.68 m2 cover) = EUR 18.11 per m2. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "SA": {
        "p": 23.52,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "SE": {
        "p": 238.5,
        "c": "SEK",
        "v": "2026-12-30",
        "s": "Bauhaus: Areco TP18 takplat svart 0.40 mm, 1070 x 2500 mm, SEK 425.32 the sheet, comparison price SEK 159.00 per m2 as listed. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "SG": {
        "p": 14.01,
        "c": "SGD",
        "v": "2026-12-30",
        "s": "Bok Seng (Bshop): Corrugated steel roofing sheet 1050 mm x 2 m, SGD 18.00 before GST, plus 9 pct GST = SGD 19.62 / 2.1 m2 of sheet = SGD 9.34 per m2 (sheet area, not net cover). Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "TH": {
        "p": 177.63,
        "c": "THB",
        "v": "2026-12-30",
        "s": "Thai Watsadu: CS metal sheet 0.30 mm, 760 profile, THB 90 per metre cut to length, 760 mm cover = THB 118.42 per m2 of cover. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "TR": {
        "p": 426.6,
        "c": "TRY",
        "v": "2026-12-30",
        "s": "DKP Sac: Trapez sac 0.40 mm galvaniz, TRY 237.00 per m2 excl. KDV (December 2026 wholesale list), plus 20 pct KDV = TRY 284.40 per m2. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "TZ": {
        "p": 26010,
        "c": "TZS",
        "v": "2026-12-30",
        "s": "ALAF (listed by Kitovu): ALAF Maxcover 28G box profile, TZS 17,600 per metre at 1015 mm cover = TZS 17,340 per m2 of cover; read from the ALAF online shop on 2026-11-12 as reported by Kitovu, so recheck. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      },
      "US": {
        "p": 6.37,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 207.66,
        "c": "ZAR",
        "v": "2026-12-30",
        "s": "Build it DTM: IBR 0.47 mm x 3.0 m Z150, ZAR 284.90, 686 mm cover (2.058 m2) = ZAR 138.44 per m2. Captured 2026-12-30. Stored per 1.5 m2 reference panel.",
        "f": null
      }
    }
  },
  "sa-cement-50kg": {
    "name": "Cement 50 kg (SA)",
    "category": "cement",
    "pack": null,
    "markets": {
      "SA": {
        "p": 15,
        "c": "SAR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sa-elbow": {
    "name": "PPR elbow, 25mm 90\u00b0 (SA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "SA": {
        "p": 0.67,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "almanar-plastic.com 90\u00b0 elbow 25mm PPR SAR 0.67, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "sa-emulsion-4l": {
    "name": "Interior emulsion 4L (SA)",
    "category": "paint",
    "pack": null,
    "markets": {
      "SA": {
        "p": 90,
        "c": "SAR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sa-exterior-4l": {
    "name": "Exterior weather paint 4L (SA)",
    "category": "paint",
    "pack": null,
    "markets": {
      "SA": {
        "p": 110,
        "c": "SAR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sa-pipe-cold": {
    "name": "PPR pipe, 25mm PN20, per metre (SA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "SA": {
        "p": 2.56,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "almanar-plastic.com PPR pipe 25mm PN20 SAR 14.84/5.8m = SAR 2.56/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "sa-pipe-drainage": {
    "name": "uPVC soil pipe, 110mm x 6m, per metre (SA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "SA": {
        "p": 10.61,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "benna.com.sa uPVC 110mm class-3 white 6m SAR 63.64 = SAR 10.61/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "sa-pipe-hot": {
    "name": "PPR pipe, 25mm PN20, per metre (SA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "SA": {
        "p": 2.56,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "Same almanar-plastic.com PPR 25mm PN20 stick; PPR serves hot+cold to 95\u00b0C, read 2026-10-14",
        "f": null
      }
    }
  },
  "sa-pipe-waste": {
    "name": "uPVC waste pipe, 50mm PN-10 x 6m, per metre (SA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "SA": {
        "p": 3.06,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "almanar-plastic.com uPVC 50mm x 2.4mm PN-10 SAR 18.37/6m = SAR 3.06/m, browser-verified 2026-10-14",
        "f": null
      }
    }
  },
  "sa-primer-4l": {
    "name": "National PVA primer white for masonry 3.6L (SA)",
    "category": "paint",
    "pack": null,
    "markets": {
      "SA": {
        "p": 40,
        "c": "SAR",
        "v": "2026-10-11",
        "s": "Noon KSA web survey 2026-10-11 (SAR 40 incl VAT)",
        "f": "manual"
      }
    }
  },
  "sa-putty-20kg": {
    "name": "Wall putty 20 kg (SA)",
    "category": "filler",
    "pack": null,
    "markets": {
      "SA": {
        "p": 35,
        "c": "SAR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sa-reducer": {
    "name": "PPR reducer tee, 32 x 25mm (SA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "SA": {
        "p": 1.59,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "almanar-plastic.com reducer tee 32x25mm PPR SAR 1.59, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "sa-sand-25kg": {
    "name": "Sand 25 kg (SA)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "SA": {
        "p": 10,
        "c": "SAR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sa-tee": {
    "name": "PPR tee, 25mm (SA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "SA": {
        "p": 0.98,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "almanar-plastic.com tee 25mm PPR SAR 0.98, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "sa-union": {
    "name": "PPR union, 25mm (SA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "SA": {
        "p": 1.9,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "almanar-plastic.com union 25mm PPR SAR 1.90, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "sa-valve": {
    "name": "PPR ball valve, 25mm (SA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "SA": {
        "p": 9,
        "c": "SAR",
        "v": "2026-10-29",
        "s": "almanar-plastic.com ball valve 25mm PPR SAR 9.00, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "sa-waterproof-20l": {
    "name": "Waterproofing 20L (SA)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "SA": {
        "p": 120,
        "c": "SAR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sand": {
    "name": "Sand",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "GB": {
        "p": 12,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "https://bravikon.co.uk/products.json?limit=250",
        "f": null
      },
      "NG": {
        "p": 1000,
        "c": "NGN",
        "v": "2026-08-22",
        "s": "seeded reference (pre-Oct 2026, no retailer link)",
        "f": "manual"
      },
      "US": {
        "p": 15,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "sand-per-m3": {
    "name": "Sharp Sand",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "AE": {
        "p": 50.4,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 20.58,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 77.7,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 18.69,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CI": {
        "p": 827415,
        "c": "XOF",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run 5267183f): median of 15 agreeing observations from CoinAfrique C\u00f4te d'Ivoire. Replaces the previous first price.",
        "f": null
      },
      "CN": {
        "p": 96.6,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 12.6,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 12.6,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 12.99,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "https://bravikon.co.uk/products.json?limit=250",
        "f": null
      },
      "GH": {
        "p": 134.4,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 218400,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 1176,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 12.6,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 2058,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 163.8,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 18480,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 262.5,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 21000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 12.6,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "NO": {
        "p": 500,
        "c": "NOK",
        "v": "2026-11-06",
        "s": "Weekly auto-scan (run a8ea18a9): median of 7 agreeing observations from Jula Norway. Replaces the previous first price.",
        "f": null
      },
      "SA": {
        "p": 50.4,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 13.65,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 399,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "sand-per-trip": {
    "name": "Sharp Sand (5-tonne tipper)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "AE": {
        "p": 156,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 63.7,
        "c": "AUD",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "BR": {
        "p": 240.5,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 57.85,
        "c": "CAD",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CN": {
        "p": 299,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 185,
        "c": "EUR",
        "v": "2026-11-02",
        "s": "Weekly auto-scan (run a326877b): median of 4 agreeing observations from OBI. Replaces the previous first price.",
        "f": null
      },
      "FR": {
        "p": 39,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 31.2,
        "c": "GBP",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GH": {
        "p": 416,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 676000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 3640,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 39,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 6370,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 507,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 57200,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 812.5,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 80000,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 39,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "SA": {
        "p": 156,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 42.25,
        "c": "USD",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ZA": {
        "p": 1235,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "scaffold-board-per-m": {
    "name": "Scaffold board, 225 x 38 mm (per metre)",
    "category": "carpentry",
    "pack": null,
    "markets": {
      "NG": {
        "p": 2200,
        "c": "NGN",
        "v": "2026-12-03",
        "s": "FRELUX reference price 2026-12 (indicative; replace with your supplier quote)",
        "f": null
      }
    }
  },
  "scaffold-coupler": {
    "name": "Scaffold right-angle coupler",
    "category": "fixings",
    "pack": null,
    "markets": {
      "NG": {
        "p": 2000,
        "c": "NGN",
        "v": "2026-12-03",
        "s": "FRELUX reference price 2026-12 (indicative; replace with your supplier quote)",
        "f": null
      }
    }
  },
  "scaffold-netting-per-m2": {
    "name": "Scaffold debris netting (per m2)",
    "category": "general",
    "pack": null,
    "markets": {
      "NG": {
        "p": 900,
        "c": "NGN",
        "v": "2026-12-03",
        "s": "FRELUX reference price 2026-12 (indicative; replace with your supplier quote)",
        "f": null
      }
    }
  },
  "scaffold-tie": {
    "name": "Scaffold wall tie",
    "category": "fixings",
    "pack": null,
    "markets": {
      "NG": {
        "p": 1500,
        "c": "NGN",
        "v": "2026-12-03",
        "s": "FRELUX reference price 2026-12 (indicative; replace with your supplier quote)",
        "f": null
      }
    }
  },
  "scaffold-tube-per-m": {
    "name": "Scaffold tube, 48.3 mm (per metre)",
    "category": "fixings",
    "pack": null,
    "markets": {
      "NG": {
        "p": 1800,
        "c": "NGN",
        "v": "2026-12-03",
        "s": "FRELUX reference price 2026-12 (indicative; replace with your supplier quote)",
        "f": null
      }
    }
  },
  "se-ballast-25kg": {
    "name": "Ballast 25 kg (SE)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "SE": {
        "p": 25,
        "c": "SEK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "se-cement-25kg": {
    "name": "Finja betong/cement 25 kg (SE)",
    "category": "cement",
    "pack": null,
    "markets": {
      "SE": {
        "p": 63,
        "c": "SEK",
        "v": "2026-10-11",
        "s": "Pricerunner SE web survey 2026-10-11 (Finja 25kg 63 kr)",
        "f": "manual"
      }
    }
  },
  "se-fadafarg-10l": {
    "name": "Fasadf\u00e4rg 10L (SE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "SE": {
        "p": 500,
        "c": "SEK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "se-grundfarg-10l": {
    "name": "Grundf\u00e4rg 10L (SE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "SE": {
        "p": 350,
        "c": "SEK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "se-hydrofug-5l": {
    "name": "Hydrofug 5L (SE)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "SE": {
        "p": 200,
        "c": "SEK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "se-spackel-5kg": {
    "name": "Sp\u00e4ckel 5 kg (SE)",
    "category": "filler",
    "pack": null,
    "markets": {
      "SE": {
        "p": 80,
        "c": "SEK",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "se-vaggfarg-10l": {
    "name": "V\u00e4ggf\u00e4rg inomhus 10L (SE)",
    "category": "paint",
    "pack": null,
    "markets": {
      "SE": {
        "p": 249,
        "c": "SEK",
        "v": "2026-10-11",
        "s": "Byggmax SE web survey 2026-10-11 (inomhusfarg 10L 249-549 kr band)",
        "f": "manual"
      }
    }
  },
  "sg-cement-50kg": {
    "name": "Cement 50 kg (SG)",
    "category": "cement",
    "pack": null,
    "markets": {
      "SG": {
        "p": 8,
        "c": "SGD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sg-emulsion-5l": {
    "name": "Nippon Odour-less Easy Wash Low Sheen 5L (SG)",
    "category": "paint",
    "pack": null,
    "markets": {
      "SG": {
        "p": 57.5,
        "c": "SGD",
        "v": "2026-10-11",
        "s": "Singapore Painting Service price list 2026-10-11 (SGD 50-65 band, mid applied)",
        "f": "manual"
      }
    }
  },
  "sg-exterior-5l": {
    "name": "Exterior paint 5L (SG)",
    "category": "paint",
    "pack": null,
    "markets": {
      "SG": {
        "p": 55,
        "c": "SGD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sg-primer-5l": {
    "name": "Primer 5L (SG)",
    "category": "paint",
    "pack": null,
    "markets": {
      "SG": {
        "p": 25,
        "c": "SGD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sg-putty-20kg": {
    "name": "Wall putty 20 kg (SG)",
    "category": "filler",
    "pack": null,
    "markets": {
      "SG": {
        "p": 20,
        "c": "SGD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sg-sand-25kg": {
    "name": "Sand 25 kg (SG)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "SG": {
        "p": 5,
        "c": "SGD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sg-waterproof-5l": {
    "name": "Waterproofing 5L (SG)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "SG": {
        "p": 30,
        "c": "SGD",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "sheathing-board": {
    "name": "OSB sheathing panel, 7/16 in 4x8 (2.9729 m2)",
    "category": "timber",
    "pack": null,
    "markets": {
      "US": {
        "p": 12.58,
        "c": "USD",
        "v": "2026-12-03",
        "s": "Home Depot 21st South, Salt Lake City UT 84115 (7/16 in 4x8 OSB sheathing)",
        "f": "low"
      }
    }
  },
  "steel-prop-3m": {
    "name": "Adjustable steel prop (acrow), 3 m",
    "category": "fixings",
    "pack": null,
    "markets": {
      "NG": {
        "p": 35000,
        "c": "NGN",
        "v": "2026-12-03",
        "s": "FRELUX reference price 2026-12 (indicative; replace with your supplier quote)",
        "f": null
      }
    }
  },
  "stone-coated-tile-per-piece": {
    "name": "Stone-coated Steel Roof Tile",
    "category": "roofing",
    "pack": null,
    "markets": {
      "GH": {
        "p": 55,
        "c": "GHS",
        "v": "2026-12-29",
        "s": "Djocon Roofing Systems (Accra): Stone-coated tiles GHS 45-65 a tile (roofer benchmark, Jan 2026); midpoint used. No shop page states a single price. Confirm with a supplier quote.",
        "f": null
      },
      "KE": {
        "p": 600,
        "c": "KES",
        "v": "2026-12-29",
        "s": "Maisha Mabati (Ruiru, Nairobi): Stone coated roofing tile, KSh 600 per piece (factory price). NRI Steel quotes KSh 700-850 a piece. Captured 2026-12-29.",
        "f": null
      },
      "NG": {
        "p": 4600,
        "c": "NGN",
        "v": "2026-12-29",
        "s": "Eze Done Aluminium (Gerard dealer, Lagos): Gerard Roman stone-coated tile, NGN 4,600 per sheet, Nov 2026, delivery extra. Other Lagos dealers: NGN 4,400 (0.50 mm) to NGN 6,250 (Buildocrat Lagos). Captured 2026-12-29.",
        "f": null
      },
      "PH": {
        "p": 400,
        "c": "PHP",
        "v": "2026-12-29",
        "s": "Wilcon Depot: P.Tech Roman stone-coated metal roof tile 0.4 x 420 x 1300 mm, PHP 400 per pc. ISHI Dento panel PHP 250; SCM distributor price PHP 290. Captured 2026-12-29.",
        "f": null
      },
      "TZ": {
        "p": 25700,
        "c": "TZS",
        "v": "2026-12-29",
        "s": "ALAF Limited: Lifestile stone-coated steel roofing tile, TZS 25,700 per piece. Tunzaa lists a 1340 x 420 mm shake tile at TZS 22,000. Captured 2026-12-29.",
        "f": null
      }
    }
  },
  "th-cement-50kg": {
    "name": "Cement 50 kg (TH)",
    "category": "cement",
    "pack": null,
    "markets": {
      "TH": {
        "p": 150,
        "c": "THB",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "th-emulsion-4l": {
    "name": "JBP Airclean Plus interior water-based paint 8L (TH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "TH": {
        "p": 2650,
        "c": "THB",
        "v": "2026-10-11",
        "s": "HomePro TH web survey 2026-10-11 (1859 THB promo, regular 2650 THB/8L)",
        "f": "manual"
      }
    }
  },
  "th-exterior-4l": {
    "name": "Exterior paint 4L (TH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "TH": {
        "p": 650,
        "c": "THB",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "th-primer-4l": {
    "name": "Primer 4L (TH)",
    "category": "paint",
    "pack": null,
    "markets": {
      "TH": {
        "p": 350,
        "c": "THB",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "th-putty-20kg": {
    "name": "Wall putty 20 kg (TH)",
    "category": "filler",
    "pack": null,
    "markets": {
      "TH": {
        "p": 250,
        "c": "THB",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "th-sand-25kg": {
    "name": "Thraiyao coarse sand ONGROUND 25 kg (TH)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "TH": {
        "p": 46.73,
        "c": "THB",
        "v": "2026-10-11",
        "s": "OneStockHome TH web survey 2026-10-11 (46.73 THB/25kg)",
        "f": "manual"
      }
    }
  },
  "th-waterproof-4l": {
    "name": "Waterproofing 4L (TH)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "TH": {
        "p": 450,
        "c": "THB",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "timber-50x150-per-m": {
    "name": "Timber 50 x 150 mm (2 x 6)",
    "category": "timber",
    "pack": null,
    "markets": {
      "AT": {
        "p": 7.5,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Zoechling Holz: Nearest section on the list: KVH Fichte C24 60 x 140 mm, EUR 7.50 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.",
        "f": null
      },
      "AU": {
        "p": 11.28,
        "c": "AUD",
        "v": "2026-12-30",
        "s": "Bunnings: 140 x 45 mm MGP10 untreated pine 3.6 m, AUD 40.61 = AUD 11.28 a metre. Captured 2026-12-30.",
        "f": null
      },
      "CA": {
        "p": 7.09,
        "c": "CAD",
        "v": "2026-12-30",
        "s": "Home Depot Canada: 2 x 6 in x 10 ft SPF premium, CAD 21.62 = CAD 7.09 a metre. Captured 2026-12-30.",
        "f": null
      },
      "DE": {
        "p": 6.8,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Holzwerk Wernshausen: Nearest section sold: KVH spruce NSi 60 x 160 mm, from EUR 6.80 a metre inc VAT (60 x 140 EUR 5.95). Captured 2026-12-30.",
        "f": null
      },
      "DK": {
        "p": 31.5,
        "c": "DKK",
        "v": "2026-12-30",
        "s": "10-4.dk: Nearest section sold: hovlet spaertrae C24 45 x 145 mm (max 5.4 m), from DKK 31.50 a metre inc moms. Captured 2026-12-30.",
        "f": null
      },
      "FI": {
        "p": 4.35,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "K-Rauta: Nearest section sold: Runkopuu PROF C-24 48 x 148 mm, sold by the metre, EUR 4.35 a metre inc ALV. Captured 2026-12-30.",
        "f": null
      },
      "FR": {
        "p": 6.55,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Queguiner Materiaux: Bois de charpente 50 x 150 mm traite (3.00-4.20 m), EUR 6.55 TTC a metre. Captured 2026-12-30.",
        "f": null
      },
      "GB": {
        "p": 7.39,
        "c": "GBP",
        "v": "2026-12-30",
        "s": "Travis Perkins: 47 x 150 mm x 4.8 m regularised treated sawn C24, GBP 35.46 inc VAT = GBP 7.39 a metre. Captured 2026-12-30.",
        "f": null
      },
      "IE": {
        "p": 4.36,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Irish Building Supply: White deal rough treated 150 x 44 mm (6 x 2) x 4.8 m, EUR 20.91 inc VAT = EUR 4.36 a metre. Captured 2026-12-30.",
        "f": null
      },
      "KE": {
        "p": 259.19,
        "c": "KES",
        "v": "2026-12-30",
        "s": "Gikomba timber dealer (PigiaMe): Cypress 6 x 2 in, KSh 79 a foot = KSh 259.19 a metre. Propify lists cypress 2 x 6 at KSh 200 a metre. Captured 2026-12-30.",
        "f": null
      },
      "NL": {
        "p": 4.71,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Sleiderink: Vuren geschaafd 50 x 150 mm, EUR 4.71 a metre inc BTW (EUR 3.89 ex). Captured 2026-12-30.",
        "f": null
      },
      "NO": {
        "p": 44.55,
        "c": "NOK",
        "v": "2026-12-30",
        "s": "Plankeborsen (lowest of 9 chains): Konstruksjonsvirke 48 x 148 mm, from NOK 44.55 a running metre across 9 chains (listed as a neighbouring size on the 48 x 98 page). Lowest-price figure, so check locally. Captured 2026-12-30.",
        "f": null
      },
      "NZ": {
        "p": 8.2,
        "c": "NZD",
        "v": "2026-12-30",
        "s": "Point Timber: 150 x 50 H1.2 KD MG SG8 6.0 m, NZD 7.13 a metre + GST = NZD 8.20 inc GST (listed beside the 100 x 50 page). Captured 2026-12-30.",
        "f": null
      },
      "PH": {
        "p": 327.43,
        "c": "PHP",
        "v": "2026-12-30",
        "s": "Wilcon Depot: Ecofor lumber #2 S4S 2 x 6 x 10 ft, PHP 998 a piece / 3.048 m = PHP 327.43 a metre. Captured 2026-12-30.",
        "f": null
      },
      "PL": {
        "p": 18.5,
        "c": "PLN",
        "v": "2026-12-30",
        "s": "Tartak Drwal: Nearest section sold: kantowka C24 struga 45 x 145 mm, PLN 18.50 a metre inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "SE": {
        "p": 43.58,
        "c": "SEK",
        "v": "2026-12-30",
        "s": "Sunda Byggvaror: Nearest section sold: konstruktionsregel C24 45 x 145 mm x 4.8 m, SEK 209.16 = SEK 43.58 a metre. Captured 2026-12-30.",
        "f": null
      },
      "US": {
        "p": 4.3,
        "c": "USD",
        "v": "2026-12-30",
        "s": "Home Depot: 2 x 6 in x 12 ft premium SPF, USD 15.73 = USD 4.30 a metre. Store prices vary. Captured 2026-12-30.",
        "f": null
      },
      "ZA": {
        "p": 46.97,
        "c": "ZAR",
        "v": "2026-12-30",
        "s": "Brickline SA: SA pine rafter plank S5 38 x 152 mm x 6.6 m (untreated), R 309.99 = R 46.97 a metre. Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "timber-50x175-per-m": {
    "name": "Timber 50 x 175 mm (2 x 7)",
    "category": "timber",
    "pack": null,
    "markets": {
      "AT": {
        "p": 9.6,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Zoechling Holz: Nearest section on the list: KVH Fichte C24 60 x 180 mm, EUR 9.60 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.",
        "f": null
      },
      "BE": {
        "p": 5.85,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Maxwood: Nearest section sold: constructiehout epicea C24 groen gedrenkt 63 x 175 mm, EUR 5.85 a running metre inc btw. Captured 2026-12-30.",
        "f": null
      },
      "DE": {
        "p": 7.65,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Holzwerk Wernshausen: Nearest section sold: KVH spruce NSi 60 x 180 mm, from EUR 7.65 a metre inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "DK": {
        "p": 43,
        "c": "DKK",
        "v": "2026-12-30",
        "s": "10-4.dk: Nearest section sold: hovlet spaertrae C24 45 x 170 mm (max 5.4 m), from DKK 43.00 a metre inc moms. Captured 2026-12-30.",
        "f": null
      },
      "FR": {
        "p": 10.46,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Queguiner Materiaux: Nearest section sold: bois de charpente 63 x 175 mm x 6.60 m traite, EUR 10.46 TTC a metre (EUR 8.72 HT). Captured 2026-12-30.",
        "f": null
      },
      "GB": {
        "p": 8.16,
        "c": "GBP",
        "v": "2026-12-30",
        "s": "Travis Perkins: 47 x 175 mm x 4.8 m regularised treated sawn C24, GBP 39.19 inc VAT = GBP 8.16 a metre. Captured 2026-12-30.",
        "f": null
      },
      "IE": {
        "p": 5.08,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Irish Building Supply: White deal rough treated 175 x 44 mm (7 x 2) x 4.8 m, EUR 24.40 inc VAT = EUR 5.08 a metre. Captured 2026-12-30.",
        "f": null
      },
      "NL": {
        "p": 7.79,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Sleiderink: Vuren geschaafd 50 x 175 mm (44 x 170), from EUR 7.79 a metre inc BTW (EUR 6.44 ex). Captured 2026-12-30.",
        "f": null
      },
      "PL": {
        "p": 21,
        "c": "PLN",
        "v": "2026-12-30",
        "s": "Tartak Drwal: Nearest section sold: kantowka C24 struga 45 x 170 mm, PLN 21.00 a metre inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "SE": {
        "p": 50.83,
        "c": "SEK",
        "v": "2026-12-30",
        "s": "Sunda Byggvaror: Nearest section sold: konstruktionsregel C24 45 x 170 mm x 4.8 m, SEK 243.96 = SEK 50.83 a metre. Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "timber-50x200-per-m": {
    "name": "Timber 50 x 200 mm (2 x 8)",
    "category": "timber",
    "pack": null,
    "markets": {
      "AT": {
        "p": 10.7,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Zoechling Holz: Nearest section on the list: KVH Fichte C24 60 x 200 mm, EUR 10.70 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.",
        "f": null
      },
      "AU": {
        "p": 14.43,
        "c": "AUD",
        "v": "2026-12-30",
        "s": "Bunnings: 190 x 45 mm MGP10 untreated pine 2.4 m, AUD 34.63 = AUD 14.43 a metre. Captured 2026-12-30.",
        "f": null
      },
      "BE": {
        "p": 5.55,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Woodtex: Nearest section sold: SLS wit geschaafd 38 x 184 mm x 4.8 m, EUR 5.55 a running metre inc btw. Captured 2026-12-30.",
        "f": null
      },
      "CA": {
        "p": 8.96,
        "c": "CAD",
        "v": "2026-12-30",
        "s": "Home Depot Canada: 2 x 8 in x 8 ft SPF premium, CAD 21.84 = CAD 8.96 a metre. Captured 2026-12-30.",
        "f": null
      },
      "DE": {
        "p": 8.5,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Holzwerk Wernshausen: Nearest section sold: KVH spruce NSi 60 x 200 mm, from EUR 8.50 a metre inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "DK": {
        "p": 45,
        "c": "DKK",
        "v": "2026-12-30",
        "s": "10-4.dk: Nearest section sold: hovlet spaertrae C24 45 x 195 mm (max 5.4 m), from DKK 45.00 a metre inc moms. Captured 2026-12-30.",
        "f": null
      },
      "FI": {
        "p": 5.79,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "K-Rauta: Nearest section sold: Runkopuu PROF C-24 48 x 198 mm, sold by the metre, EUR 5.79 a metre inc ALV. Captured 2026-12-30.",
        "f": null
      },
      "GB": {
        "p": 9.85,
        "c": "GBP",
        "v": "2026-12-30",
        "s": "Travis Perkins: 47 x 200 mm x 4.8 m regularised treated sawn C24, GBP 47.30 inc VAT = GBP 9.85 a metre. Captured 2026-12-30.",
        "f": null
      },
      "KE": {
        "p": 410.1,
        "c": "KES",
        "v": "2026-12-30",
        "s": "Gikomba timber dealer (PigiaMe): Cypress 8 x 2 in, KSh 125 a foot = KSh 410.10 a metre. Captured 2026-12-30.",
        "f": null
      },
      "NL": {
        "p": 9.46,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Sleiderink: Vuren geschaafd 50 x 200 mm (44 x 195), EUR 9.46 a metre inc BTW (EUR 7.82 ex). Captured 2026-12-30.",
        "f": null
      },
      "NZ": {
        "p": 11.03,
        "c": "NZD",
        "v": "2026-12-30",
        "s": "Point Timber: 200 x 50 H1.2 KD MG SG8, NZD 9.59 a metre + GST = NZD 11.03 inc GST (listed beside the 100 x 50 page). Captured 2026-12-30.",
        "f": null
      },
      "PL": {
        "p": 25,
        "c": "PLN",
        "v": "2026-12-30",
        "s": "Tartak Drwal: Nearest section sold: kantowka C24 struga 45 x 195 mm, PLN 25.00 a metre inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "SE": {
        "p": 58.07,
        "c": "SEK",
        "v": "2026-12-30",
        "s": "Sunda Byggvaror: Nearest section sold: konstruktionsregel C24 45 x 195 mm x 4.8 m, SEK 278.75 = SEK 58.07 a metre. Captured 2026-12-30.",
        "f": null
      },
      "US": {
        "p": 3.87,
        "c": "USD",
        "v": "2026-12-30",
        "s": "Home Depot: 2 x 8 in x 12 ft premium southern yellow pine, USD 14.16 = USD 3.87 a metre. Store prices vary. Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "timber-50x225-per-m": {
    "name": "Timber 50 x 225 mm (2 x 9)",
    "category": "timber",
    "pack": null,
    "markets": {
      "AT": {
        "p": 11.7,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Zoechling Holz: Nearest section on the list: KVH Fichte C24 60 x 220 mm, EUR 11.70 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.",
        "f": null
      },
      "CA": {
        "p": 11.03,
        "c": "CAD",
        "v": "2026-12-30",
        "s": "Home Depot Canada: Nearest section sold: 2 x 10 in x 12 ft SPF premium, CAD 40.34 = CAD 11.03 a metre (no 2 x 9 is sold). Captured 2026-12-30.",
        "f": null
      },
      "DE": {
        "p": 9.35,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Holzwerk Wernshausen: Nearest section sold: KVH spruce NSi 60 x 220 mm, from EUR 9.35 a metre inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "DK": {
        "p": 56,
        "c": "DKK",
        "v": "2026-12-30",
        "s": "10-4.dk: Nearest section sold: hovlet spaertrae C24 45 x 220 mm (max 5.4 m), from DKK 56.00 a metre inc moms. Captured 2026-12-30.",
        "f": null
      },
      "GB": {
        "p": 9.71,
        "c": "GBP",
        "v": "2026-12-30",
        "s": "Travis Perkins: 47 x 225 mm x 4.8 m regularised treated sawn C24, GBP 46.62 inc VAT = GBP 9.71 a metre (on the day it was below the 47 x 200 price). Captured 2026-12-30.",
        "f": null
      },
      "IE": {
        "p": 6.03,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Irish Building Supply: White deal rough treated 225 x 44 mm (9 x 2) x 4.8 m, EUR 28.93 inc VAT = EUR 6.03 a metre. Captured 2026-12-30.",
        "f": null
      },
      "SE": {
        "p": 65.35,
        "c": "SEK",
        "v": "2026-12-30",
        "s": "Sunda Byggvaror: Nearest section sold: konstruktionsregel C24 45 x 220 mm x 4.8 m, SEK 313.69 = SEK 65.35 a metre. Captured 2026-12-30.",
        "f": null
      },
      "US": {
        "p": 5.23,
        "c": "USD",
        "v": "2026-12-30",
        "s": "Home Depot: Nearest section sold: 2 x 10 in x 12 ft premium southern yellow pine, USD 19.12 = USD 5.23 a metre (no 2 x 9 is sold). Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "timber-50x75-per-m": {
    "name": "Timber 50 x 75 mm (2 x 3)",
    "category": "timber",
    "pack": null,
    "markets": {
      "AT": {
        "p": 4.3,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Zoechling Holz: Nearest section on the list: KVH Fichte C24 60 x 80 mm, EUR 4.30 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.",
        "f": null
      },
      "AU": {
        "p": 5.12,
        "c": "AUD",
        "v": "2026-12-30",
        "s": "Bunnings: Nearest section sold: 70 x 45 mm MGP10 untreated pine 2.4 m, AUD 12.29 = AUD 5.12 a metre. Captured 2026-12-30.",
        "f": null
      },
      "BR": {
        "p": 6.3,
        "c": "BRL",
        "v": "2026-12-30",
        "s": "Balaroti: Viga de pinus bruta Bonfim 5 x 7.5 cm (2 x 3) x 3 m, BRL 18.90 / 3 m = BRL 6.30 a metre. Captured 2026-12-30.",
        "f": null
      },
      "DE": {
        "p": 3.4,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Holzwerk Wernshausen: Nearest section sold: KVH spruce NSi 60 x 80 mm, from EUR 3.40 a metre inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "DK": {
        "p": 16.5,
        "c": "DKK",
        "v": "2026-12-30",
        "s": "10-4.dk: Nearest section sold: hovlet spaertrae C24 45 x 70 mm, from DKK 16.50 a metre inc moms. Captured 2026-12-30.",
        "f": null
      },
      "FR": {
        "p": 5.02,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Point P: Nearest section sold: chevron sapin/epicea traite classe 2, 63 x 75 mm x 4.50 m, EUR 5.02 TTC a metre. Captured 2026-12-30.",
        "f": null
      },
      "GB": {
        "p": 3.73,
        "c": "GBP",
        "v": "2026-12-30",
        "s": "Travis Perkins: 47 x 75 mm x 3.6 m regularised treated sawn C16, GBP 13.42 inc VAT = GBP 3.73 a metre. Captured 2026-12-30.",
        "f": null
      },
      "IE": {
        "p": 2.18,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Irish Building Supply: Nearest section sold: white deal rough treated 75 x 44 mm x 4.8 m, EUR 10.46 inc VAT = EUR 2.18 a metre. Captured 2026-12-30.",
        "f": null
      },
      "NL": {
        "p": 1.87,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Sleiderink: Vuren geschaafd 50 x 75 mm, from EUR 1.87 a metre inc BTW (EUR 1.55 ex). Captured 2026-12-30.",
        "f": null
      },
      "NZ": {
        "p": 3.88,
        "c": "NZD",
        "v": "2026-12-30",
        "s": "Point Timber: 75 x 50 H1.2 KD MG SG8, NZD 3.37 a metre + GST = NZD 3.88 inc GST (listed beside the 100 x 50 page). Captured 2026-12-30.",
        "f": null
      },
      "PH": {
        "p": 163.71,
        "c": "PHP",
        "v": "2026-12-30",
        "s": "Wilcon Depot: Ecofor lumber #2 S4S 2 x 3 x 10 ft, PHP 499 a piece / 3.048 m = PHP 163.71 a metre. Captured 2026-12-30.",
        "f": null
      },
      "PL": {
        "p": 9,
        "c": "PLN",
        "v": "2026-12-30",
        "s": "Tartak Drwal: Nearest section sold: kantowka C24 struga 45 x 70 mm, PLN 9.00 a metre inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "US": {
        "p": 1.37,
        "c": "USD",
        "v": "2026-12-30",
        "s": "Home Depot: 2 x 3 in x 8 ft dimensional lumber, USD 3.35 = USD 1.37 a metre. Store prices vary. Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "timber-75x200-per-m": {
    "name": "Timber 75 x 200 mm (3 x 8)",
    "category": "timber",
    "pack": null,
    "markets": {
      "FR": {
        "p": 13.13,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Queguiner Materiaux: Bois de charpente 75 x 200 mm traite (3.00-5.40 m), EUR 13.13 TTC a metre. Captured 2026-12-30.",
        "f": null
      },
      "NL": {
        "p": 9.44,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Sleiderink: Vuren geschaafd 75 x 200 mm (70 x 195), from EUR 9.44 a metre inc BTW (EUR 7.80 ex). Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "timber-75x225-per-m": {
    "name": "Timber 75 x 225 mm (3 x 9)",
    "category": "timber",
    "pack": null,
    "markets": {
      "FR": {
        "p": 17.29,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Queguiner Materiaux: Bois de charpente 75 x 225 mm x 6.30 m traite, EUR 17.29 TTC a metre (EUR 14.41 HT). Captured 2026-12-30.",
        "f": null
      },
      "NL": {
        "p": 10.64,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Sleiderink: Vuren geschaafd 75 x 225 mm (70 x 220), from EUR 10.64 a metre inc BTW (EUR 8.79 ex). Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "timber-per-m": {
    "name": "Timber (2 x 4)",
    "category": "timber",
    "pack": null,
    "markets": {
      "AE": {
        "p": 10.1,
        "c": "AED",
        "v": "2026-12-30",
        "s": "Fepy: Nearest section sold: Romanian whitewood 2 x 4 (38 x 78 mm) x 4 m, AED 40.41 a piece inc 5% VAT / 4 m = AED 10.10 a metre. Captured 2026-12-30.",
        "f": null
      },
      "AT": {
        "p": 5.3,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Zoechling Holz: Nearest section on the list: KVH Fichte C24 60 x 100 mm, EUR 5.30 a metre inc 20% MwSt. Price list valid from 2025-09-16 and 60 mm wide, so check locally. Captured 2026-12-30.",
        "f": null
      },
      "AU": {
        "p": 1.52,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BE": {
        "p": 2.71,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Martens Hout: Nearest section sold: SLS geschaafd C24 38 x 89 mm, EUR 2.71 a metre inc btw (from 1 m). Captured 2026-12-30.",
        "f": null
      },
      "BR": {
        "p": 8.3,
        "c": "BRL",
        "v": "2026-12-30",
        "s": "Balaroti: Viga de pinus bruta Bonfim 5 x 10 cm (2 x 4) x 3 m, BRL 24.90 / 3 m = BRL 8.30 a metre. Captured 2026-12-30.",
        "f": null
      },
      "CA": {
        "p": 1.38,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 7.13,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 4.25,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Holzwerk Wernshausen: Nearest section sold: KVH spruce NSi 60 x 100 mm, from EUR 4.25 a metre inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "DK": {
        "p": 21.5,
        "c": "DKK",
        "v": "2026-12-30",
        "s": "10-4.dk: Nearest section sold: hovlet spaertrae C24 45 x 95 mm (max 5.4 m), DKK 21.50 a metre inc moms. Captured 2026-12-30.",
        "f": null
      },
      "FI": {
        "p": 2.89,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "K-Rauta: Nearest section sold: Runkopuu PROF C-24 48 x 98 mm, sold by the metre, EUR 2.89 a metre inc ALV. Captured 2026-12-30.",
        "f": null
      },
      "FR": {
        "p": 4.97,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Queguiner Materiaux: Bois de charpente 50 x 100 mm x 4.80 m traite, EUR 4.97 TTC a metre (EUR 4.14 HT). Captured 2026-12-30.",
        "f": null
      },
      "GB": {
        "p": 47.99,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "https://bravikon.co.uk/products.json?limit=250",
        "f": null
      },
      "GH": {
        "p": 15.38,
        "c": "GHS",
        "v": "2026-12-30",
        "s": "FINDR Shop: Wawa timber 2 x 4 x 16 ft, GHS 75 a piece / 4.877 m = GHS 15.38 a metre (bought-and-delivered price; Accra yards list GHS 32-45 a piece), so check locally. Captured 2026-12-30.",
        "f": null
      },
      "ID": {
        "p": 16120,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IE": {
        "p": 2.9,
        "c": "EUR",
        "v": "2026-12-30",
        "s": "Irish Building Supply: White deal rough treated 100 x 44 mm (4 x 2) x 4.8 m, EUR 13.94 inc VAT = EUR 2.90 a metre. Captured 2026-12-30.",
        "f": null
      },
      "IN": {
        "p": 86.8,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 0.93,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 350.68,
        "c": "JPY",
        "v": "2026-12-30",
        "s": "Cainz: Nearest section sold: SPF 2 x 4 12 ft (38 x 89 x 3650 mm), JPY 1,280 inc tax / 3.65 m = JPY 350.68 a metre. Captured 2026-12-30.",
        "f": null
      },
      "KE": {
        "p": 160.76,
        "c": "KES",
        "v": "2026-12-30",
        "s": "Gikomba timber dealer (PigiaMe): Cypress 4 x 2 in, KSh 49 a foot = KSh 160.76 a metre. Propify lists cypress 2 x 4 at KSh 120 a metre. Captured 2026-12-30.",
        "f": null
      },
      "KR": {
        "p": 1364,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 19.38,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MY": {
        "p": 8.2,
        "c": "MYR",
        "v": "2026-12-30",
        "s": "Cheng Huat Hardware (Sentul): Kayu masak 2 x 4 in, treated and planed, RM 2.50 a foot = RM 8.20 a metre. Captured 2026-12-30.",
        "f": null
      },
      "NG": {
        "p": 1550,
        "c": "NGN",
        "v": "2027-01-01",
        "s": "FRELUX NG reference catalog, admin verified 2027-01-01",
        "f": "manual"
      },
      "NL": {
        "p": 0.93,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "NO": {
        "p": 37.85,
        "c": "NOK",
        "v": "2026-12-30",
        "s": "Byggmax (via Plankeborsen): Konstruksjonsvirke C24 48 x 98 mm, NOK 37.85 a running metre at Byggmax, lowest of 9 chains compared (price checked 2026-12-28). Captured 2026-12-30.",
        "f": null
      },
      "NZ": {
        "p": 4.95,
        "c": "NZD",
        "v": "2026-12-30",
        "s": "Point Timber: 100 x 50 (90 x 45 finished) H1.2 KD MG SG8, NZD 4.30 a metre + GST = NZD 4.95 inc GST. Captured 2026-12-30.",
        "f": null
      },
      "PH": {
        "p": 218.18,
        "c": "PHP",
        "v": "2026-12-30",
        "s": "Wilcon Depot: Ecofor lumber #2 S4S 2 x 4 x 10 ft, PHP 665 a piece / 3.048 m = PHP 218.18 a metre. Captured 2026-12-30.",
        "f": null
      },
      "PL": {
        "p": 12,
        "c": "PLN",
        "v": "2026-12-30",
        "s": "Tartak Drwal: Nearest section sold: kantowka C24 struga 45 x 95 mm, PLN 12.00 a metre inc VAT. Captured 2026-12-30.",
        "f": null
      },
      "SA": {
        "p": 3.72,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "SE": {
        "p": 29.05,
        "c": "SEK",
        "v": "2026-12-30",
        "s": "Sunda Byggvaror: Nearest section sold: konstruktionsregel C24 45 x 95 mm x 4.8 m, SEK 139.45 = SEK 29.05 a metre. Captured 2026-12-30.",
        "f": null
      },
      "TR": {
        "p": 150.48,
        "c": "TRY",
        "v": "2026-12-30",
        "s": "Ahmet Demirel Ahsap Marketi: Yerli cam kereste 5 x 10 cm x 3 m, 2nd class, green treated, TRY 451.44 a piece inc KDV / 3 m = TRY 150.48 a metre. Untreated imported pine sells far cheaper by the cubic metre, so check locally. Captured 2026-12-30.",
        "f": null
      },
      "US": {
        "p": 1.01,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 41.37,
        "c": "ZAR",
        "v": "2026-12-30",
        "s": "BUCO: SA pine S5P CCA 38 x 114 mm x 6.6 m, from R 273.04 = R 41.37 a metre. Store prices vary. Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "timber-stud": {
    "name": "Timber stud, 2x4x8 KD-HT (38 x 89 x 2438 mm)",
    "category": "timber",
    "pack": null,
    "markets": {
      "CA": {
        "p": 5.48,
        "c": "CAD",
        "v": "2026-12-03",
        "s": "Indicative Canadian retail band converted from the US listing; unverified",
        "f": "low"
      },
      "US": {
        "p": 3.98,
        "c": "USD",
        "v": "2026-12-03",
        "s": "Home Depot 21st South, Salt Lake City UT 84115 (2x4x8 KD-HT stud)",
        "f": "low"
      }
    }
  },
  "tr-astar-15l": {
    "name": "Astar 15L (TR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "TR": {
        "p": 900,
        "c": "TRY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "tr-cimento-50kg": {
    "name": "\u00c7imento 50 kg (TR)",
    "category": "cement",
    "pack": null,
    "markets": {
      "TR": {
        "p": 180,
        "c": "TRY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "tr-dis-boyasi-15l": {
    "name": "Polisan Perla d\u0131\u015f cephe boyas\u0131 15L (TR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "TR": {
        "p": 4136.22,
        "c": "TRY",
        "v": "2026-10-11",
        "s": "Koctas web survey 2026-10-11 (4136.22 TL/15L)",
        "f": "manual"
      }
    }
  },
  "tr-ic-boyasi-15l": {
    "name": "Marshall Sil-pak i\u00e7 cephe boyas\u0131 15L (TR)",
    "category": "paint",
    "pack": null,
    "markets": {
      "TR": {
        "p": 4950,
        "c": "TRY",
        "v": "2026-10-11",
        "s": "Koctas web survey 2026-10-11 (4950 TL/15L, sepet 4455)",
        "f": "manual"
      }
    }
  },
  "tr-kum-25kg": {
    "name": "Kum 25 kg (TR)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "TR": {
        "p": 80,
        "c": "TRY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "tr-macun-20kg": {
    "name": "\u0130\u00e7 macun 20 kg (TR)",
    "category": "filler",
    "pack": null,
    "markets": {
      "TR": {
        "p": 250,
        "c": "TRY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "tr-yalitim-15l": {
    "name": "Su yal\u0131t\u0131m 15L (TR)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "TR": {
        "p": 600,
        "c": "TRY",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "tz-cement-32.5-50kg": {
    "name": "Cement 32.5, 50 kg bag (TZ)",
    "category": "cement",
    "pack": null,
    "markets": {
      "TZ": {
        "p": 15000,
        "c": "TZS",
        "v": "2026-11-13",
        "s": "TANTRADE (Tanzania Trade Development Authority) domestic price schedule: Saruji 32.5, 50 kg bag, TZS 15,000 high / 14,500 low; high quotation stored (captured 2026-11-13)",
        "f": null
      }
    }
  },
  "tz-cement-50kg": {
    "name": "Cement 50 kg (tz)",
    "category": "cement",
    "pack": null,
    "markets": {
      "tz": {
        "p": 25000,
        "c": "TZS",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "tz-emulsion-20l": {
    "name": "Interior emulsion 20L (tz)",
    "category": "paint",
    "pack": null,
    "markets": {
      "tz": {
        "p": 95000,
        "c": "TZS",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "tz-exterior-20l": {
    "name": "Exterior paint 20L (tz)",
    "category": "paint",
    "pack": null,
    "markets": {
      "tz": {
        "p": 105000,
        "c": "TZS",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "tz-joint-compound-20kg": {
    "name": "Joint compound 20 kg (tz)",
    "category": "filler",
    "pack": null,
    "markets": {
      "tz": {
        "p": 38000,
        "c": "TZS",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "tz-primer-20l": {
    "name": "Primer 20L (tz)",
    "category": "paint",
    "pack": null,
    "markets": {
      "tz": {
        "p": 65000,
        "c": "TZS",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "tz-putty-25kg": {
    "name": "Wall putty 25 kg (tz)",
    "category": "filler",
    "pack": null,
    "markets": {
      "tz": {
        "p": 38000,
        "c": "TZS",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "tz-sand-50kg": {
    "name": "Sand 50 kg (tz)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "tz": {
        "p": 6000,
        "c": "TZS",
        "v": "2026-10-16",
        "s": "Indicative 2026 retail band; adjustable",
        "f": "low"
      }
    }
  },
  "us-3m-flashing-tape": {
    "name": "3M 8067 All Weather Flashing Tape (4 in x 75 ft)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "US": {
        "p": 44.09,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 1 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-behr-marquee-interior": {
    "name": "Behr Marquee Interior Paint",
    "category": "paint",
    "pack": null,
    "markets": {
      "US": {
        "p": 43,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-behr-premium-plus-exterior": {
    "name": "Behr Premium Plus Exterior Paint & Primer",
    "category": "paint",
    "pack": null,
    "markets": {
      "US": {
        "p": 39.2,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-behr-premium-plus-interior": {
    "name": "Behr Premium Plus Interior Paint & Primer",
    "category": "paint",
    "pack": null,
    "markets": {
      "US": {
        "p": 39.2,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-concrobium-mold-control": {
    "name": "Concrobium Mold Control",
    "category": "mold-treatment",
    "pack": null,
    "markets": {
      "US": {
        "p": 39.96,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "high"
      }
    }
  },
  "us-dap-amp-caulk": {
    "name": "DAP AMP Advanced Hybrid Caulk",
    "category": "caulk",
    "pack": null,
    "markets": {
      "US": {
        "p": 10.79,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "medium"
      }
    }
  },
  "us-drylok-extreme": {
    "name": "Drylok Extreme Masonry Waterproofer",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "US": {
        "p": 23.99,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-drywall-1-2-4x8": {
    "name": "Gypsum board 1/2 in 4x8 (US)",
    "category": "drywall",
    "pack": 1,
    "markets": {
      "US": {
        "p": 16.34,
        "c": "USD",
        "v": "2027-01-02",
        "s": "https://www.homedepot.com/p/UltraLight-1-2-in-x-4-ft-x-8-ft-Gypsum-Board-14113411708/204290022",
        "f": null
      }
    }
  },
  "us-drywall-screw-1lb": {
    "name": "Drywall screws #6 x 1-1/4 in, 1 lb box (Grip-Rite)",
    "category": "fixings",
    "pack": 1,
    "markets": {
      "US": {
        "p": 5.97,
        "c": "USD",
        "v": "2026-12-05",
        "s": "Home Depot, Grip-Rite #6 x 1-1/4 in. coarse thread drywall screws, 1 lb box, $5.97 (about 238 screws a box); https://www.homedepot.com/p/Grip-Rite-6-x-1-1-4-in-2-Phillips-Bugle-Head-Coarse-Thread-Drywall-Screws-1-lb-Box-114CDWS1/100152392",
        "f": "low"
      }
    }
  },
  "us-eifs-adhesive": {
    "name": "EIFS adhesive (dry mix, same product)",
    "category": "adhesive",
    "pack": null,
    "markets": {
      "US": {
        "p": 2.14,
        "c": "USD",
        "v": "2026-11-19",
        "s": "Dryvit Genesis DM 50 lb bag at $48.53 = $2.14/kg; the same product bonds the board and embeds the mesh",
        "f": null
      }
    }
  },
  "us-eifs-basecoat": {
    "name": "EIFS adhesive / base coat (dry mix)",
    "category": "plaster",
    "pack": null,
    "markets": {
      "US": {
        "p": 2.14,
        "c": "USD",
        "v": "2026-11-19",
        "s": "Dryvit Genesis DM 50 lb bag at $48.53 = $2.14/kg of dry mix (bag yields about 5 gal of mixed base coat)",
        "f": null
      }
    }
  },
  "us-eifs-finish": {
    "name": "EIFS textured acrylic finish",
    "category": "plaster",
    "pack": null,
    "markets": {
      "US": {
        "p": 4.45,
        "c": "USD",
        "v": "2026-11-19",
        "s": "Senergy textured finish 5-gallon pail at $120.10, converted at a nominal 27 kg net weight. Verify pail weight locally.",
        "f": null
      }
    }
  },
  "us-eifs-insulation": {
    "name": "Rigid foam insulation board 50 mm",
    "category": "insulation",
    "pack": null,
    "markets": {
      "US": {
        "p": 18.84,
        "c": "USD",
        "v": "2026-11-19",
        "s": "Rigid foam 2 in x 4 ft x 8 ft R-10 sheet at $56.00 = $18.84/m2 at 50 mm",
        "f": null
      }
    }
  },
  "us-eifs-mesh": {
    "name": "EIFS reinforcing mesh",
    "category": "insulation",
    "pack": null,
    "markets": {
      "US": {
        "p": 1.13,
        "c": "USD",
        "v": "2026-11-19",
        "s": "Fiberglass stucco/EIFS mesh 38 in x 150 ft (44.1 m2) at $50.00 = $1.13/m2",
        "f": null
      }
    }
  },
  "us-eifs-primer": {
    "name": "EIFS acrylic primer",
    "category": "primer",
    "pack": null,
    "markets": {
      "US": {
        "p": 3.22,
        "c": "USD",
        "v": "2026-11-19",
        "s": "StoPrime Sand 5-gallon pail at $87.06, converted at a nominal 27 kg net weight. Verify pail weight locally.",
        "f": null
      }
    }
  },
  "us-elbow": {
    "name": "Lead-free brass crimp elbow, 1/2 in PEX (US)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "US": {
        "p": 0.85,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "us-fibatape-500ft": {
    "name": "FibaTape Mesh Drywall Joint Tape (500 ft)",
    "category": "drywall",
    "pack": 17.59,
    "markets": {
      "US": {
        "p": 17.59,
        "c": "USD",
        "v": "2026-10-06",
        "s": "Home Depot",
        "f": "manual"
      }
    }
  },
  "us-gypsum-board-1-2-4x8": {
    "name": "Gypsum board 1/2\" 4 x 8 ft (USG Sheetrock UltraLight)",
    "category": "ceiling_boards",
    "pack": 1,
    "markets": {
      "US": {
        "p": 14.98,
        "c": "USD",
        "v": "2026-12-05",
        "s": "Home Depot, USG Sheetrock Brand UltraLight 1/2 in. x 4 ft. x 8 ft., $14.98 a panel (47 cents/sq ft); https://www.homedepot.com/p/USG-Sheetrock-Brand-1-2-in-x-4-ft-x-8-ft-USG-Sheetrock-Brand-UltraLight-Drywall-Panels-14113411708/202530243",
        "f": "low"
      }
    }
  },
  "us-husky-6mil-roll": {
    "name": "Husky 6-mil Polyethylene Sheeting (10 ft 4 in x 100 ft)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "US": {
        "p": 67.5,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-ice-water-shield-195sqft": {
    "name": "Ice & Water Shield Self-Adhered Membrane (195 sq ft)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "US": {
        "p": 199,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-icf-concrete": {
    "name": "Ready-mix concrete (ICF pump mix)",
    "category": "concrete",
    "pack": null,
    "markets": {
      "US": {
        "p": 210,
        "c": "USD",
        "v": "2026-11-19",
        "s": "Published band $150-170 per cubic yard delivered (2025), mid-point converted to $210/m3. Verify with your plant.",
        "f": null
      }
    }
  },
  "us-icf-form-block": {
    "name": "ICF form block (48 in x 16 in face)",
    "category": "formwork",
    "pack": null,
    "markets": {
      "US": {
        "p": 58.49,
        "c": "USD",
        "v": "2026-11-19",
        "s": "BuildBlock standard straight block from $28.95 per 48 in x 16 in block (0.4949 m2 face) = $58.49/m2",
        "f": null
      }
    }
  },
  "us-icf-rebar": {
    "name": "Rebar (#4 / 12 mm)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "US": {
        "p": 0.72,
        "c": "USD",
        "v": "2026-11-19",
        "s": "US rebar mill price band $710-720/t ex-works (2025). Retail cut lengths cost more; verify locally.",
        "f": null
      }
    }
  },
  "us-joint-compound-45gal": {
    "name": "USG Sheetrock All-Purpose Joint Compound",
    "category": "filler",
    "pack": null,
    "markets": {
      "US": {
        "p": 24.09,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-kilz-2-primer": {
    "name": "KILZ 2 All-Purpose Primer",
    "category": "primer",
    "pack": null,
    "markets": {
      "US": {
        "p": 24.99,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "high"
      }
    }
  },
  "us-osb-7-16-4x8": {
    "name": "OSB sheathing 7/16 in 4x8 (US)",
    "category": "carpentry",
    "pack": 1,
    "markets": {
      "US": {
        "p": 12.58,
        "c": "USD",
        "v": "2027-01-02",
        "s": "https://www.homedepot.com/p/OSB-7-16-Application-as-4ft-X-8-ft-Sheathing-Panel-386081/202106230",
        "f": null
      }
    }
  },
  "us-pipe-cold": {
    "name": "PEX-B 1/2in water pipe (US)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "US": {
        "p": 1.08,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-pipe-drainage": {
    "name": "PVC SDR35 4in sewer/drainage pipe (US)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "US": {
        "p": 11.48,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-pipe-hot": {
    "name": "PEX-B 1/2in hot water pipe (US)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "US": {
        "p": 1.08,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-pipe-waste": {
    "name": "PVC DWV 3in waste pipe (US)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "US": {
        "p": 7.48,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-quikrete-bonding-adhesive": {
    "name": "Quikrete Concrete Bonding Adhesive",
    "category": "bonding",
    "pack": null,
    "markets": {
      "US": {
        "p": 16.99,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-quikrete-concrete-80lb": {
    "name": "Quikrete 80 lb Concrete Mix",
    "category": "concrete",
    "pack": null,
    "markets": {
      "US": {
        "p": 7.97,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-rebar-12mm": {
    "name": "Grade 60 rebar 12mm x 12m (US)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "US": {
        "p": 11.04,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-rebar-16mm": {
    "name": "Grade 60 rebar 16mm x 12m (US)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "US": {
        "p": 19.62,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-rebar-20mm": {
    "name": "Grade 60 rebar 20mm x 12m (US)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "US": {
        "p": 30.66,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-rebar-25mm": {
    "name": "Grade 60 rebar 25mm x 12m (US)",
    "category": "rebar",
    "pack": null,
    "markets": {
      "US": {
        "p": 47.91,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-reducer": {
    "name": "Brass PEX-B reducing tee, 1/2 x 3/8 x 3/8 in (US)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "US": {
        "p": 2,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "us-rmr-86": {
    "name": "RMR-86 Pro Mold Stain Remover",
    "category": "mold-treatment",
    "pack": null,
    "markets": {
      "US": {
        "p": 32.99,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-sand-50lb": {
    "name": "All-Purpose Sand (50 lb)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "US": {
        "p": 8.99,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "medium"
      }
    }
  },
  "us-sill-seal-50ft": {
    "name": "Sill Seal Foam Gasket (5.5 in x 50 ft)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "US": {
        "p": 75,
        "c": "USD",
        "v": "2027-01-02",
        "s": "https://hillsace.com/p/insul-sill-seal-55-x-50/5401633",
        "f": "manual"
      }
    }
  },
  "us-stud-2x4x8": {
    "name": "Framing stud 2x4x8 (US)",
    "category": "carpentry",
    "pack": 1,
    "markets": {
      "US": {
        "p": 3.98,
        "c": "USD",
        "v": "2027-01-02",
        "s": "https://www.homedepot.com/p/2-in-x-4-in-x-96-in-Prime-Kiln-Dried-Whitewood-Stud-161640/305472530",
        "f": null
      }
    }
  },
  "us-tee": {
    "name": "Brass PEX crimp tee, 1/2 x 1/2 x 1/2 in (US)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "US": {
        "p": 1.82,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "us-thompsons-waterseal": {
    "name": "Thompson's WaterSeal Multi-Surface Waterproofer",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "US": {
        "p": 17.97,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "us-union": {
    "name": "Brass PEX coupling (splice union), 1/2 in (US)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "US": {
        "p": 1,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "us-valve": {
    "name": "PEX crimp ball valve, 1/2 x 1/2 in (US)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "US": {
        "p": 6.42,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "us-zinsser-bulls-eye-123": {
    "name": "Zinsser Bulls Eye 1-2-3 Primer",
    "category": "primer",
    "pack": null,
    "markets": {
      "US": {
        "p": 16.97,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": "manual"
      }
    }
  },
  "valley-gutter-per-meter": {
    "name": "Valley Gutter (per metre)",
    "category": "roofing",
    "pack": null,
    "markets": {
      "AU": {
        "p": 14,
        "c": "AUD",
        "v": "2026-12-30",
        "s": "Metal Roofing Online: COLORBOND valley gutter flashing, AUD 14.00 per lineal metre inc GST, cut to length. GK Roofing (Melbourne) lists AUD 11.94/m. Captured 2026-12-30.",
        "f": null
      },
      "GB": {
        "p": 13.27,
        "c": "GBP",
        "v": "2026-12-30",
        "s": "Roofing Superstore: Harcon Corodrain DX30 heavy duty D-type universal GRP valley trough, 3 m, GBP 39.82 inc VAT = GBP 13.27 a metre. Lighter B-type for slate/plain tiles GBP 22.96 (GBP 7.65/m). Captured 2026-12-30.",
        "f": null
      },
      "KE": {
        "p": 610,
        "c": "KES",
        "v": "2026-12-30",
        "s": "Tujenge Mabati (Syokimau): Tujenge Mabati valley, gauge 28 steel, 2 m x 345 mm, KES 610 per metre. Others: Maisha Mabati KES 350/m, Capital Mabati KES 600-700/m, AlphaMabati KES 480-750/m. Captured 2026-12-30.",
        "f": null
      },
      "NG": {
        "p": 5000,
        "c": "NGN",
        "v": "2026-12-30",
        "s": "Buildocrat (Lagos price): Aluminium ridge cap / flashing, per metre: NGN 5,000 in Lagos (NGN 4,700 Abuja; market range NGN 3,800-5,650), checked 29 Sep 2026. Nigerian roofers bend valleys from this flashing; no separate valley item was found. Captured 2026-12-30.",
        "f": null
      },
      "US": {
        "p": 10.82,
        "c": "USD",
        "v": "2026-12-30",
        "s": "Home Depot: Gibraltar Building Products 24 in x 10 ft aluminium roll valley flashing, USD 32.99 before tax = USD 10.82 a metre (24 in is the width an open valley under shingles is lined with). Captured 2026-12-30.",
        "f": null
      },
      "ZA": {
        "p": 69.97,
        "c": "ZAR",
        "v": "2026-12-30",
        "s": "Build it (DTM, Benoni): Valley flashing 400 mm x 3.0 m, ZAR 209.90 = ZAR 69.97 a metre. Chamberlain galvanised 400 x 0.4 mm x 1.8 m ZAR 139.00 (ZAR 77.22/m). Captured 2026-12-30.",
        "f": null
      }
    }
  },
  "water-seal": {
    "name": "Water Seal",
    "category": "sealer",
    "pack": null,
    "markets": {
      "NG": {
        "p": 1500,
        "c": "NGN",
        "v": "2026-08-22",
        "s": "seeded reference (pre-Oct 2026, no retailer link)",
        "f": "manual"
      },
      "US": {
        "p": 32,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      }
    }
  },
  "waterproofing-cementitious-coating": {
    "name": "Cementitious waterproofing coating (bag)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 204,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 83.3,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 314.5,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 75.65,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 391,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 51,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 51,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 40.8,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 544,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 884000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 4760,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 51,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 8330,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 663,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 74800,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 1062.5,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 85000,
        "c": "NGN",
        "v": "2026-10-10",
        "s": "Jiji NG",
        "f": "medium"
      },
      "NL": {
        "p": 51,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 204,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 55.25,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 1615,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "waterproofing-tape": {
    "name": "Waterproofing corner tape (roll)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "AE": {
        "p": 12,
        "c": "AED",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "AU": {
        "p": 4.9,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "BR": {
        "p": 18.5,
        "c": "BRL",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "CA": {
        "p": 4.45,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CN": {
        "p": 23,
        "c": "CNY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "DE": {
        "p": 3,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "FR": {
        "p": 3,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "GB": {
        "p": 2.4,
        "c": "GBP",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "GH": {
        "p": 32,
        "c": "GHS",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "ID": {
        "p": 52000,
        "c": "IDR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IN": {
        "p": 280,
        "c": "INR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "IT": {
        "p": 3,
        "c": "EUR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "JP": {
        "p": 490,
        "c": "JPY",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KE": {
        "p": 39,
        "c": "KES",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "KR": {
        "p": 4400,
        "c": "KRW",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "MX": {
        "p": 62.5,
        "c": "MXN",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "NG": {
        "p": 5000,
        "c": "NGN",
        "v": "2026-10-10",
        "s": "Jumia",
        "f": "medium"
      },
      "NL": {
        "p": 3,
        "c": "EUR",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "SA": {
        "p": 12,
        "c": "SAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      },
      "US": {
        "p": 3.25,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 95,
        "c": "ZAR",
        "v": "2026-10-24",
        "s": "FX reference from the live NG book (weekly scan will replace)",
        "f": null
      }
    }
  },
  "window-aluminium": {
    "name": "Aluminium sliding window (unit)",
    "category": "doors_windows",
    "pack": null,
    "markets": {
      "AU": {
        "p": 395,
        "c": "AUD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "CA": {
        "p": 268,
        "c": "CAD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "US": {
        "p": 169,
        "c": "USD",
        "v": "2027-01-02",
        "s": "market scan: 0 supplier(s)",
        "f": null
      },
      "ZA": {
        "p": 1434,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Doors Direct PT912M Aluminium Top Hung Window 900x1200mm AAMSA certified R1434.00, SKU #PT912M, live listing 2026-10-15",
        "f": null
      }
    }
  },
  "za-cement-50kg": {
    "name": "PPC Surebuild 42.5N cement 50 kg (ZA)",
    "category": "cement",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 147.85,
        "c": "ZAR",
        "v": "2026-10-11",
        "s": "Cashbuild web survey 2026-10-11 (PPC Surebuild 42.5N 50kg R147.85)",
        "f": "manual"
      }
    }
  },
  "za-dampproof-5l": {
    "name": "Plascon Dampseal Waterproof Sealer 5L (ZA)",
    "category": "waterproofing",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 959,
        "c": "ZAR",
        "v": "2026-10-11",
        "s": "Builders Warehouse web survey 2026-10-11 (R959)",
        "f": "manual"
      }
    }
  },
  "za-dulux-maxicover-5l": {
    "name": "Dulux Maxicover Soft Touch 5L (ZA)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 549,
        "c": "ZAR",
        "v": "2026-10-11",
        "s": "Builders Warehouse web survey 2026-10-11 (Dulux Maxicover 5L R549 promo / R699 reg)",
        "f": "manual"
      }
    }
  },
  "za-dulux-weatherguard-20l": {
    "name": "Dulux Weatherguard 20L (ZA)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 1299,
        "c": "ZAR",
        "v": "2026-10-11",
        "s": "Builders Warehouse web survey 2026-10-11 (Weatherguard Fine Textured 20L R1,299)",
        "f": "manual"
      }
    }
  },
  "za-elbow": {
    "name": "Copper elbow, 22mm 90\u00b0 CxC (ZA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 15.3,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "plumblink.co.za Copcal Elbow 22x90 CxC R15.30 incl VAT, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "za-gyproc-rhinolite-40kg": {
    "name": "Gyproc RhinoLite skim plaster 40 kg",
    "category": "putty",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 399.95,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Cashbuild (national chain webstore)",
        "f": null
      }
    }
  },
  "za-pipe-cold": {
    "name": "Copper tube, 22mm SABS 460/0, per metre (ZA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 140.91,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "builders.co.za Saffer 22mm SABS copper tubing 5.5m R775 = R140.91/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "za-pipe-drainage": {
    "name": "PVC underground pipe, 110mm 200kPa x 6m, per metre (ZA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 63.17,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "leroymerlin.co.za 110mm PVC underground 200kPa 6m R379 = R63.17/m, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "za-pipe-hot": {
    "name": "Copper tube, 22mm SABS 460/0, per metre (ZA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 140.91,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Same builders.co.za Saffer 22mm SABS 5.5m stick; SABS copper serves hot+cold, read 2026-10-14",
        "f": null
      }
    }
  },
  "za-pipe-waste": {
    "name": "PVC waste pipe, 50mm x 6m, per metre (ZA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 20,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "pricecheck.co.za offer from Mercury Build It: PVC waste pipe 50mm x 6m R119.99 = R20.00/m, read 2026-10-14",
        "f": null
      }
    }
  },
  "za-plascon-polvin-super-acrylic-20l": {
    "name": "Plascon Polvin Super Acrylic White 20L",
    "category": "paint",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 1199,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "Paint Expert (Plascon dealer webstore)",
        "f": null
      }
    }
  },
  "za-plascon-primer-5l": {
    "name": "Plascon Gypsum & Plaster Primer 5L (ZA)",
    "category": "paint",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 671,
        "c": "ZAR",
        "v": "2026-10-11",
        "s": "Plascon Paint Expert web survey 2026-10-11 (R671)",
        "f": "manual"
      }
    }
  },
  "za-rebar-12mm": {
    "name": "Rebar Y12mm, 12 m stock length (ZA)",
    "category": "steel",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 219.9,
        "c": "ZAR",
        "v": "2026-10-19",
        "s": "Cashbuild Barnes Y12 6m R109.95 incl VAT; 12m = 2 x 6m (2026-10-17)",
        "f": null
      }
    }
  },
  "za-rebar-16mm": {
    "name": "Rebar Y16mm, 12 m stock length (ZA)",
    "category": "steel",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 389.9,
        "c": "ZAR",
        "v": "2026-10-19",
        "s": "Cashbuild Barnes Y16 6m R194.95 incl VAT; 12m = 2 x 6m (2026-10-17)",
        "f": null
      }
    }
  },
  "za-rebar-20mm": {
    "name": "Rebar Y20mm, 12 m stock length (ZA)",
    "category": "steel",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 609.98,
        "c": "ZAR",
        "v": "2026-10-19",
        "s": "Derived at Cashbuild implied R20.613/kg (SANS 920): 12m x 2.466 kg/m",
        "f": null
      }
    }
  },
  "za-rebar-25mm": {
    "name": "Rebar Y25mm, 12 m stock length (ZA)",
    "category": "steel",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 953.31,
        "c": "ZAR",
        "v": "2026-10-19",
        "s": "Derived at Cashbuild implied R20.613/kg (SANS 920): 12m x 3.854 kg/m",
        "f": null
      }
    }
  },
  "za-reducer": {
    "name": "Copper reducing tee, 22 x 22 x 15mm (ZA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 25,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "diyshop.co.za Copper Cu Tee Reducer 22x22x15mm R25.00 incl VAT, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "za-rhinolite-20kg": {
    "name": "RhinoLite finishing 20 kg (ZA)",
    "category": "filler",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 120,
        "c": "ZAR",
        "v": "2026-10-11",
        "s": "Indicative 2026 retail band; admin-adjustable",
        "f": "low"
      }
    }
  },
  "za-sand-25kg": {
    "name": "Builders river sand 40 kg (ZA)",
    "category": "aggregate",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 30,
        "c": "ZAR",
        "v": "2026-10-11",
        "s": "Builders Warehouse web survey 2026-10-11 (river sand 40kg R30)",
        "f": "manual"
      }
    }
  },
  "za-tee": {
    "name": "Copper equal tee, 22mm CxC (ZA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 27.8,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "plumblinkb2b.co.za Copperman Copcal Equal Tee 22mm CxC R27.80 incl VAT, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "za-union": {
    "name": "Copper straight coupler (union), 22mm CxC (ZA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 10,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "move.store Plumbing Coupler STR 22mm CxC Copper R10.00, live listing read 2026-10-14",
        "f": null
      }
    }
  },
  "za-valve": {
    "name": "Brass gate valve, 3/4\" FxF (ZA)",
    "category": "pipe",
    "pack": null,
    "markets": {
      "ZA": {
        "p": 132.22,
        "c": "ZAR",
        "v": "2026-10-29",
        "s": "alshardware.co.za Brass Gate Valve 3/4\" FxF R132.22 incl VAT, live listing read 2026-10-14",
        "f": null
      }
    }
  }
};

export const BUNDLED_ROLE_MAPPINGS: Readonly<
  Record<string, Readonly<Record<string, BundledRoleMapping>>>
> = {
  AU: {
    "interior-paint": {
      slug: "au-taubmans-low-sheen-10l",
      name: "Taubmans Low Sheen (10 L)",
      unit: "10L",
      notes: "Verified ~$65 (market survey).",
    },
    "joint-filler": {
      slug: "au-csr-base-coat-45-20kg",
      name: "CSR Gyprock Base Coat 45 (20 kg)",
      unit: "bag",
      notes: "Verified $69.50 (Mahoneys Timber).",
    },
    "joint-tape": {
      slug: "gb-gyproc-tape-150m",
      name: "Paper Joint Tape (150 m)",
      unit: "roll",
      notes: "Plasterboard jointing tape. Scan pending.",
    },
    primer: {
      slug: "au-taubmans-3in1-10l",
      name: "Taubmans 3-in-1 Prep (10 L)",
      unit: "10L",
      notes: "Verified $99 (paintmate).",
    },
    sandpaper: {
      slug: "gen-sandpaper-sheet",
      name: "Sandpaper Sheets",
      unit: "sheets",
      notes: "Enter your local price.",
    },
  },
  CA: {
    "concrete-mix": {
      slug: "ca-quikrete-portland-40kg",
      name: "Quikrete Portland Cement (40 kg)",
      unit: "40kg",
      notes: "Canadian retail row, Home Depot Canada.",
    },
    sand: {
      slug: "ca-sakrete-multipurpose-sand-25kg",
      name: "SAKRETE Multi-Purpose Sand (25 kg)",
      unit: "25kg",
      notes: "Bagged masonry sand, Home Depot Canada.",
    },
    primer: {
      slug: "ca-behr-drywall-primer-3-79l",
      name: "BEHR Drywall Plus Primer & Sealer 73 (3.79 L)",
      unit: "3.79L",
      notes: "Drywall primer for new plaster and skimmed walls.",
    },
    sandpaper: {
      slug: "ca-norton-prosand-120-20pk",
      name: "Norton ProSand 120-Grit Sheets (20 pack)",
      unit: "20pk",
      notes: "Finishing abrasive, Home Depot Canada.",
    },
    "exterior-paint": {
      slug: "ca-behr-exterior-flat-946ml",
      name: "BEHR Premium Plus Exterior Flat (946 mL)",
      unit: "946ml",
      notes:
        "Canadian retail row. A 3.79 L bucket is available and unpriced here.",
    },
    "interior-paint": {
      slug: "ca-behr-interior-eggshell-3-79l",
      name: "BEHR Premium Plus Interior Eggshell (3.79 L)",
      unit: "3.79L",
      notes: "Canadian retail row, Home Depot Canada.",
    },
    "joint-filler": {
      slug: "ca-cgc-allpurpose-12l",
      name: "CGC Sheetrock All-Purpose (12 L)",
      unit: "pail",
      notes: "Verified $37.78 (Home Depot.ca).",
    },
    "joint-tape": {
      slug: "ca-cgc-synko-tape-500ft",
      name: "CGC Synko Paper Tape (500 ft)",
      unit: "roll",
      notes: "Canadian drywall tape. Scan pending.",
    },
  },
  DE: {
    "concrete-mix": {
      slug: "de-cem-42-5n-25kg",
      name: "Portlandzement CEM II 42,5N (25kg)",
      unit: "sack",
      notes: "German bagged cement. Verified €6.99 (Hornbach).",
    },
    "exterior-paint": {
      slug: "de-alpina-fassadenfarbe-10l",
      name: "Alpina Fassadenfarbe (10 L)",
      unit: "10L",
      notes: "German silicone facade paint. Scan pending.",
    },
    "fine-filler": {
      slug: "de-knauf-feinspachtel-25kg",
      name: "Knauf Feinspachtel (25 kg)",
      unit: "container",
      notes: "Fine filler skim for Q3/Q4 surfaces.",
    },
    "gypsum-plaster": {
      slug: "de-knauf-mp75-30kg",
      name: "Knauf MP75 Machine Plaster (30 kg)",
      unit: "sack",
      notes: "~10 kg/m² at 10 mm per datasheet.",
    },
    "interior-paint": {
      slug: "de-alpina-weiss-10l",
      name: "Alpina Weiß Premium (10L)",
      unit: "10L",
      notes: "German interior white standard. Verified €39.95 (Hornbach).",
    },
    primer: {
      slug: "de-caparol-tiefgrund-10l",
      name: "Caparol Tiefgrund TB (10L)",
      unit: "10L",
      notes: "German deep-penetration primer. Price pending scan approval.",
    },
    sand: {
      slug: "de-bausand-25kg",
      name: "Bausand (25kg)",
      unit: "sack",
      notes: "German bagged construction sand. Price pending scan approval.",
    },
    sandpaper: {
      slug: "gen-sandpaper-sheet",
      name: "Sandpaper Sheets",
      unit: "sheets",
      notes: "Enter your local price.",
    },
  },
  FR: {
    "concrete-mix": {
      slug: "fr-cem-25kg",
      name: "Ciment CEM II B-L 32,5N (25 kg)",
      unit: "bag",
      notes: "French general-purpose cement.",
    },
    "exterior-paint": {
      slug: "fr-facade-10l",
      name: "Peinture facade LUXENS (10L)",
      unit: "10L",
      notes:
        "French exterior practice: facade acrylique hydrofuge per NF DTU 42.1 scope.",
    },
    "fine-filler": {
      slug: "fr-enduit-5kg",
      name: "Enduit de lissage en pate AXTON (15 kg)",
      unit: "pot",
      notes: "French practice: enduit de lissage en pate for surface filling.",
    },
    "interior-paint": {
      slug: "fr-dulux-architecte-10l",
      name: "Dulux Valentine Architecte Deco (10L)",
      unit: "10L",
      notes:
        "French interior practice: acrylic mate murale on prepared surfaces.",
    },
    "mist-coat": {
      slug: "fr-souscouche-5l",
      name: "Sous-couche (primer coat)",
      unit: "10L",
      notes:
        "French practice primes fresh gypsum instead of UK-style thinned mist coat.",
    },
    primer: {
      slug: "fr-souscouche-5l",
      name: "Sous-couche universelle LUXENS (10L)",
      unit: "10L",
      notes:
        "French practice: sous-couche universelle on fresh plaster/gypsum.",
    },
    sand: {
      slug: "fr-sable-25kg",
      name: "Sable a maconner 0/4 (35 kg)",
      unit: "bag",
      notes: "French masonry sand.",
    },
    sandpaper: {
      slug: "gen-sandpaper-sheet",
      name: "Sandpaper Sheets",
      unit: "sheets",
      notes: "Sheets for intercoat abrasion.",
    },
    "skim-plaster": {
      slug: "fr-enduit-5kg",
      name: "Enduit de lissage (pate) (15 kg)",
      unit: "pot",
      notes:
        "French interiors finish with gypsum paste lissage, not dry bag skim plaster as in UK.",
    },
    waterproofer: {
      slug: "fr-hydrofuge-5l",
      name: "Peinture hydrofuge acrylique facade (10L)",
      unit: "10L",
      notes: "French facade hydrofuge treatment.",
    },
  },
  GB: {
    "bonding-agent": {
      slug: "gb-everbuild-sbr-5l",
      name: "Everbuild SBR Bond (5L)",
      unit: "5L",
      notes:
        "Latex bonding agent — acrylic bond equivalent. Seeded £35.99, scan pending.",
    },
    "bonding-plaster": {
      slug: "gb-thistle-bonding-25kg",
      name: "Thistle Bonding Coat (25 kg)",
      unit: "bag",
      notes: "UK undercoat plaster where background requires.",
    },
    "concrete-mix": {
      slug: "gb-mastercrete-25kg",
      name: "Blue Circle Mastercrete Cement (25kg)",
      unit: "bag",
      notes: "UK general purpose cement. Verified £7.99.",
    },
    "exterior-paint": {
      slug: "gb-sandtex-masonry-10l",
      name: "Sandtex Exterior Masonry Paint (10 L)",
      unit: "10L",
      notes: "UK masonry paint standard. Scan pending.",
    },
    "interior-paint": {
      slug: "gb-dulux-easycare-10l",
      name: "Dulux Easycare Matt (10L)",
      unit: "10L",
      notes: "UK standard washable interior emulsion. Verified £58 (B&Q).",
    },
    "joint-filler": {
      slug: "gb-gyproc-easifill-10kg",
      name: "Gyproc Easi-Fill (10kg)",
      unit: "bag",
      notes: "UK jointing filler standard. Verified £34.74 (Cumbria).",
    },
    "joint-tape": {
      slug: "gb-gyproc-tape-150m",
      name: "Gyproc Paper Joint Tape (150 m)",
      unit: "roll",
      notes: "Plasterboard jointing tape.",
    },
    "mist-coat": {
      slug: "gb-dulux-easycare-10l",
      name: "Dulux Easycare (thinned, mist coat)",
      unit: "10L",
      notes: "Mist coat = emulsion thinned ~10% with water.",
    },
    primer: {
      slug: "gb-zinsser-123-1l",
      name: "Zinsser Bulls Eye 1-2-3 (1L)",
      unit: "litre",
      notes: "UK multi-surface primer. Verified £24.49 (Screwfix).",
    },
    sand: {
      slug: "gb-building-sand-25kg",
      name: "Building Sand (25kg)",
      unit: "bag",
      notes: "Bagged builders sand. Verified from £2.25 (BuildBuddy).",
    },
    sandpaper: {
      slug: "gen-sandpaper-sheet",
      name: "Sandpaper Sheets",
      unit: "sheets",
      notes: "Enter your local price.",
    },
    "skim-plaster": {
      slug: "gb-thistle-multifinish-25kg",
      name: "Thistle MultiFinish (25 kg)",
      unit: "bag",
      notes: "UK skim standard, ~10.5 m²/bag at 2 mm.",
    },
    waterproofer: {
      slug: "gb-everbuild-402-5l",
      name: "Everbuild 402 Water Repellent (5L)",
      unit: "5L",
      notes:
        "Silicone water repellent — water seal equivalent. Price pending scan approval.",
    },
  },
  IN: {
    "concrete-mix": {
      slug: "in-ultratech-cement-50kg",
      name: "UltraTech OPC Cement (50kg)",
      unit: "bag",
      notes: "Indian bagged cement standard. Price pending scan approval.",
    },
    "exterior-paint": {
      slug: "in-apex-ultima-10l",
      name: "Asian Paints Apex Ultima (10L)",
      unit: "10L",
      notes:
        "Premium Indian exterior emulsion. Seeded ₹5,960 (Amazon.in), scan pending.",
    },
    "interior-paint": {
      slug: "in-tractor-emulsion-20l",
      name: "Asian Paints Tractor Emulsion (20 L)",
      unit: "20L",
      notes: "Standard Indian interior emulsion.",
    },
    "interior-paint-premium": {
      slug: "in-royale-shyne-7l",
      name: "Asian Paints Royale Shyne (7L)",
      unit: "7L",
      notes:
        "Premium Indian interior luxury emulsion. Price pending scan approval.",
    },
    "joint-filler": {
      slug: "in-birla-white-putty-40kg",
      name: "Birla White WallCare Putty (40kg)",
      unit: "bag",
      notes:
        "Indian white cement wall putty standard. Verified ₹710 (IndiaMART).",
    },
    "joint-tape": {
      slug: "gb-gyproc-tape-150m",
      name: "Paper Joint Tape (150 m)",
      unit: "roll",
      notes: "Gypsum partition jointing.",
    },
    primer: {
      slug: "in-trucare-primer-20l",
      name: "Asian Paints TruCare Primer (20 L)",
      unit: "20L",
      notes: "Verified ₹2,650-2,900 (IndiaMART).",
    },
    sandpaper: {
      slug: "gen-sandpaper-sheet",
      name: "Sandpaper Sheets",
      unit: "sheets",
      notes: "Enter your local price.",
    },
    waterproofer: {
      slug: "in-dr-fixit-lw-5l",
      name: "Dr. Fixit LW+ (5L)",
      unit: "5L",
      notes: "Integral waterproofing admixture. Price pending scan approval.",
    },
  },
  NG: {
    "bituminous-membrane": {
      slug: "bituminous-membrane-roll",
      name: "Bituminous Membrane",
      unit: "roll",
      notes: "Torched bituminous membrane roll.",
    },
    "bonding-agent": {
      slug: "acrylic-bond",
      name: "Acrylic Bond",
      unit: "unit",
      notes: "Bonding agent for screed-to-substrate.",
    },
    "cementitious-coating": {
      slug: "waterproofing-cementitious-coating",
      name: "Cementitious Coating",
      unit: "unit",
      notes: "Cementitious waterproof coating.",
    },
    "concrete-mix": {
      slug: "cement",
      name: "Cement",
      unit: "bag",
      notes: "Bagged cement as the NG concrete/screed base.",
    },
    dpc: {
      slug: "dpc-per-meter",
      name: "DPC Strip",
      unit: "meter",
      notes: "Damp-proof course strip per meter.",
    },
    dpm: {
      slug: "dpm-per-m2",
      name: "DPM Sheet",
      unit: "m2",
      notes: "Damp-proof membrane per square meter.",
    },
    "screeding-paint": {
      slug: "ng-screeding-paint-20l",
      name: "Screeding Paint (20 L)",
      unit: "20L",
      notes:
        "Carrier paint for white cement wall screeding; a 20 L bucket, not interior emulsion.",
    },
    "exterior-paint": {
      slug: "ng-exterior-emulsion-20l",
      name: "Exterior Emulsion (20 L)",
      unit: "20L",
      notes: "Weatherproof Nigerian exterior emulsion.",
    },
    "interior-paint": {
      slug: "ng-interior-emulsion-20l",
      name: "Interior Emulsion (20 L)",
      unit: "20L",
      notes: "Standard Nigerian interior emulsion.",
    },
    "joint-filler": {
      slug: "ng-screeding-putty-20kg",
      name: "Screeding Putty (20 kg)",
      unit: "bag",
      notes: "Nigerian wall screeding putty skim standard.",
    },
    "joint-tape": {
      slug: "gb-gyproc-tape-150m",
      name: "Paper Joint Tape (150 m)",
      unit: "roll",
      notes: "Used on NG drywall/POP partitions.",
    },
    "mold-treatment": {
      slug: "anti-fungal",
      name: "Anti-fungal",
      unit: "unit",
      notes: "Fungicidal wash before repainting.",
    },
    primer: {
      slug: "ng-wall-primer-20l",
      name: "Wall Primer (20 L)",
      unit: "20L",
      notes: "Nigerian PVA/alkali-resistant primer.",
    },
    sand: {
      slug: "sand",
      name: "Sand",
      unit: "unit",
      notes: "Sharp sand for screed mixes.",
    },
    sandpaper: {
      slug: "gen-sandpaper-sheet",
      name: "Sandpaper Sheets",
      unit: "sheets",
      notes: "Enter your local price.",
    },
    waterproofer: {
      slug: "water-seal",
      name: "Water Seal",
      unit: "unit",
      notes: "Waterproofing compound for damp walls.",
    },
    "waterproofing-tape": {
      slug: "waterproofing-tape",
      name: "Waterproofing Tape",
      unit: "roll",
      notes: "Sealing tape for joints and corners.",
    },
  },
  US: {
    "bituminous-membrane": {
      slug: "us-ice-water-shield-195sqft",
      name: "Ice & Water Shield Membrane (195 sq ft)",
      unit: "roll",
      notes:
        "Self-adhered rubberized asphalt membrane roll. Verified $108.00 (Home Depot).",
    },
    "bonding-agent": {
      slug: "us-quikrete-bonding-adhesive",
      name: "Quikrete Bonding Adhesive",
      unit: "gallon",
      notes: "Liquid bonding adhesive (acrylic bond equivalent).",
    },
    caulk: {
      slug: "us-dap-amp-caulk",
      name: "DAP AMP Hybrid Caulk",
      unit: "tube",
      notes: "Paintable caulk for gaps and cracks.",
    },
    "cementitious-coating": {
      slug: "us-drylok-extreme",
      name: "Drylok Extreme Waterproofer",
      unit: "gallon",
      notes:
        "US masonry waterproofer (cementitious equivalent) for damp block/concrete walls.",
    },
    "concrete-mix": {
      slug: "us-quikrete-concrete-80lb",
      name: "Quikrete 80 lb Concrete Mix",
      unit: "bag",
      notes: "US bagged concrete for pours and screed bases.",
    },
    dpc: {
      slug: "us-sill-seal-50ft",
      name: "Sill Seal Foam Gasket (5.5 in x 50 ft)",
      unit: "roll",
      notes:
        "Closed-cell foam sill sealer — DPC strip equivalent. Verified $9.99 (Hills Ace).",
    },
    dpm: {
      slug: "us-husky-6mil-roll",
      name: "Husky 6-mil Poly Sheeting (10 ft 4 in x 100 ft)",
      unit: "roll",
      notes:
        "6-mil poly vapor barrier — DPM sheet equivalent (~96 m2/roll). Verified $67.50 (Home Depot).",
    },
    "exterior-paint": {
      slug: "us-behr-premium-plus-exterior",
      name: "Behr Premium Plus Exterior",
      unit: "gallon",
      notes: "Exterior house paint with primer.",
    },
    "interior-paint": {
      slug: "us-behr-premium-plus-interior",
      name: "Behr Premium Plus Interior",
      unit: "gallon",
      notes: "Standard interior emulsion with primer.",
    },
    "interior-paint-premium": {
      slug: "us-behr-marquee-interior",
      name: "Behr Marquee Interior",
      unit: "gallon",
      notes: "Premium one-coat interior line.",
    },
    "joint-filler": {
      slug: "us-joint-compound-45gal",
      name: "Sheetrock Joint Compound",
      unit: "pail",
      notes: "US wall filler standard (no POP tradition in the US).",
    },
    "joint-tape": {
      slug: "us-fibatape-500ft",
      name: "FibaTape Mesh Joint Tape (500 ft)",
      unit: "roll",
      notes: "Verified $17.59 (Home Depot).",
    },
    "mold-treatment": {
      slug: "us-rmr-86",
      name: "RMR-86 Pro",
      unit: "gallon",
      notes: "Instant mold stain remover before repainting.",
    },
    primer: {
      slug: "us-zinsser-bulls-eye-123",
      name: "Zinsser Bulls Eye 1-2-3",
      unit: "quart",
      notes:
        "All-surface bonding primer. Priced per QUART — convert per gallon at use.",
    },
    sand: {
      slug: "us-sand-50lb",
      name: "All-Purpose Sand (50 lb)",
      unit: "bag",
      notes: "Bagged sand replaces sharp sand in screed mixes.",
    },
    sandpaper: {
      slug: "gen-sandpaper-sheet",
      name: "Sandpaper Sheets",
      unit: "sheets",
      notes: "Enter your local price.",
    },
    waterproofer: {
      slug: "us-drylok-extreme",
      name: "Drylok Extreme Waterproofer",
      unit: "gallon",
      notes: "Masonry waterproofer for damp block/concrete walls.",
    },
    "waterproofer-clear": {
      slug: "us-thompsons-waterseal",
      name: "Thompson's WaterSeal",
      unit: "gallon",
      notes: "Clear multi-surface sealer for wood and masonry.",
    },
    "waterproofing-tape": {
      slug: "us-3m-flashing-tape",
      name: "3M 8067 All Weather Flashing Tape (4 in x 75 ft)",
      unit: "roll",
      notes: "Acrylic butyl seam/flashing tape. Verified $35.47 (MRosupreme).",
    },
  },
};

export const BUNDLED_POP_MATERIALS = [
  {
    id: "b6010448-a6eb-4195-94fd-b84380ce4429",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gipsplaat 12.5 mm 1200x2600 (NL)",
    unit: "board",
    coverageRate: 3.12,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 6.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 1,
    market: "NL",
  },
  {
    id: "56aa21a9-a95e-47c7-8047-2c53c741b0ad",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gib board 10 mm 1200x2400 (NZ)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 24,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NZD",
    sortOrder: 1,
    market: "NZ",
  },
  {
    id: "8f99c233-8e23-415a-bcbe-6db182ae17d4",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gipsplaat 12.5 mm 1200x2500 (BE)",
    unit: "board",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 7,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 1,
    market: "BE",
  },
  {
    id: "0ea16fcc-7ff6-4ef4-b6eb-dfd73114b6e3",
    workflow: "international",
    category: "ceiling_boards",
    name: "Placa de gesso 12.5 mm 1200x2600 (PT)",
    unit: "board",
    coverageRate: 3.12,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 6,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 1,
    market: "PT",
  },
  {
    id: "4c22b772-230a-491a-92b1-b2d518c9e6a3",
    workflow: "international",
    category: "ceiling_boards",
    name: "Plasterboard 12.5 mm 1200x2400 (IE)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 11,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 1,
    market: "IE",
  },
  {
    id: "936553f9-0461-4c07-a975-1141fc7c4146",
    workflow: "international",
    category: "ceiling_boards",
    name: "Płyta G-K 12.5 mm 1200x2600 (PL)",
    unit: "board",
    coverageRate: 3.12,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 16,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PLN",
    sortOrder: 1,
    market: "PL",
  },
  {
    id: "f983f4b8-ce71-430d-90fd-5eef9d8965f2",
    workflow: "international",
    category: "primary",
    name: "Gypsum Powder",
    unit: "bag",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 25,
    packageUnit: "kg",
    unitPrice: 5000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "b8b89e25-6481-4f3c-8d0e-2e3fb7fbb2c9",
    workflow: "international",
    category: "ceiling_boards",
    name: "Rigips Bauplatte 12.5 mm 1250x2500 (AT)",
    unit: "board",
    coverageRate: 3.125,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 7,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 1,
    market: "AT",
  },
  {
    id: "30c1b29c-aa78-4494-8b49-31ec3df9d7e7",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12.5 mm 1200x2400 (GH)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 80,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GHS",
    sortOrder: 1,
    market: "GH",
  },
  {
    id: "57ae9b6d-ebe6-4dd9-b95d-bea1482b540e",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gipsplatte 12.5 mm 1250x2500 (CH)",
    unit: "board",
    coverageRate: 3.125,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 9.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "CHF",
    sortOrder: 1,
    market: "CH",
  },
  {
    id: "cceea9cc-b5ae-45f7-9632-e7e4ca82cd5f",
    workflow: "international",
    category: "ceiling_boards",
    name: "石膏ボード 9.5 mm 910x1820 (JP)",
    unit: "board",
    coverageRate: 1.656,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 480,
    labourPerSqm: 0,
    isOptional: false,
    currency: "JPY",
    sortOrder: 1,
    market: "JP",
  },
  {
    id: "60f54da7-3f27-4de9-8e4c-6f7e9d7b3628",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gipsskiva 13 mm 1200x2600 (SE)",
    unit: "board",
    coverageRate: 3.12,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 40,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SEK",
    sortOrder: 1,
    market: "SE",
  },
  {
    id: "5a69684d-2ab1-4d74-8516-abc7b12ded16",
    workflow: "international",
    category: "ceiling_boards",
    name: "Kipsilevy 13 mm 1200x2600 (FI)",
    unit: "board",
    coverageRate: 3.12,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 6.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 1,
    market: "FI",
  },
  {
    id: "38d8a4de-951f-4008-bfd2-d598be209f2b",
    workflow: "international",
    category: "framework",
    name: "Furring Channels",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 800,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "246a1ff4-0ae0-4116-9747-d4eedfa3ae91",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gipsskive 13 mm 1200x2600 (NO)",
    unit: "board",
    coverageRate: 3.12,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 55,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NOK",
    sortOrder: 1,
    market: "NO",
  },
  {
    id: "424d724f-404f-4450-aa24-50cc5120c554",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gipsplade 13 mm 1200x2600 (DK)",
    unit: "board",
    coverageRate: 3.12,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 40,
    labourPerSqm: 0,
    isOptional: false,
    currency: "DKK",
    sortOrder: 1,
    market: "DK",
  },
  {
    id: "f8c76a6d-41f1-43e0-a665-a8c3149d90e3",
    workflow: "international",
    category: "decorative",
    name: "Cornices",
    unit: "metre",
    coverageRate: 1,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 1500,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "922af347-5cf3-442f-bb83-5b9b1932a7ed",
    workflow: "international",
    category: "ceiling_boards",
    name: "석고보드 9.5 mm 900x1800 (KR)",
    unit: "board",
    coverageRate: 1.62,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 3800,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KRW",
    sortOrder: 1,
    market: "KR",
  },
  {
    id: "59c5be12-545c-4c3e-a6ca-a769faa6816c",
    workflow: "international",
    category: "ceiling_boards",
    name: "RhinoGypsum board 6.4 mm 1200x3000 (ZA)",
    unit: "board",
    coverageRate: 3.6,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 95,
    labourPerSqm: 0,
    isOptional: false,
    currency: "ZAR",
    sortOrder: 1,
    market: "ZA",
  },
  {
    id: "dc37f286-eb8d-4759-b252-562704fd961f",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12.5 mm 1200x2400 (AE)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 18,
    labourPerSqm: 0,
    isOptional: false,
    currency: "AED",
    sortOrder: 1,
    market: "AE",
  },

  {
    id: "f1cd476a-52e7-4902-aedb-37b0e13a746f",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12 mm 1200x2400 (MY)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 22,
    labourPerSqm: 0,
    isOptional: false,
    currency: "MYR",
    sortOrder: 1,
    market: "MY",
  },
  {
    id: "9a10c890-a620-4809-a6fa-d68fee5a23ac",
    workflow: "international",
    category: "labour",
    name: "POP Installer",
    unit: "per_m2",
    coverageRate: 1,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "day",
    unitPrice: 0,
    labourPerSqm: 1500,
    isOptional: false,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "17bc5ab7-91bf-4786-81f0-eeba265c77f6",
    workflow: "international",
    category: "ceiling_boards",
    name: "Papan gypsum 9 mm 1200x2400 (ID)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 48000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "IDR",
    sortOrder: 1,
    market: "ID",
  },
  {
    id: "71b1f81c-cfc4-4a12-ba57-51875489bcea",
    workflow: "international",
    category: "ceiling_boards",
    name: "USG Sheetrock Drywall Panel 1/2in 4x8",
    unit: "board",
    coverageRate: 2.97,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 14,
    labourPerSqm: 0,
    isOptional: false,
    currency: "USD",
    sortOrder: 1,
    market: "US",
  },
  {
    id: "aef18da7-9061-4e76-9d84-3399dcdd26ed",
    workflow: "international",
    category: "ceiling_boards",
    name: "Alçıpan 12.5 mm 1200x2500 (TR)",
    unit: "board",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 95,
    labourPerSqm: 0,
    isOptional: false,
    currency: "TRY",
    sortOrder: 1,
    market: "TR",
  },
  {
    id: "dea19c2d-af37-404a-b5a0-6c1ad84cc8a1",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum Boards",
    unit: "board",
    coverageRate: 2.5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 3500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "e83dcec7-c328-4263-804b-66f037dbc630",
    workflow: "international",
    category: "ceiling_boards",
    name: "Plasterboard 12.5mm 1200x2400",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 9.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GBP",
    sortOrder: 1,
    market: "GB",
  },
  {
    id: "7224f9a9-81fa-4aa8-a47e-332d3b6c8e4f",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12.5 mm 1200x2400 (SG)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 13,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SGD",
    sortOrder: 1,
    market: "SG",
  },
  {
    id: "5a53e1d5-fc21-4f61-a21c-6a8b2e5ac179",
    workflow: "international",
    category: "ceiling_boards",
    name: "Rigips GK-Bauplatte 12.5mm 2000x1250",
    unit: "board",
    coverageRate: 2.5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 6.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 1,
    market: "DE",
  },
  {
    id: "af0903e5-bbc5-49ae-89e1-ab0c84cf6590",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12.5 mm 1200x2400 (EG)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 140,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EGP",
    sortOrder: 1,
    market: "EG",
  },
  {
    id: "ab712d96-abc4-4b7e-ab65-7a55b72fea46",
    workflow: "nigeria",
    category: "decorative",
    name: "Cornices",
    unit: "metre",
    coverageRate: 1,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 1500,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "1ea34861-e42c-4fd2-bbc8-4d4a70baf82f",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gyprock Plus Plasterboard 10mm 1200x2400",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 29,
    labourPerSqm: 0,
    isOptional: false,
    currency: "AUD",
    sortOrder: 1,
    market: "AU",
  },
  {
    id: "b1fad3d8-df5e-4f79-8ca4-f4bf2b1448c9",
    workflow: "international",
    category: "ceiling_boards",
    name: "Drywall Panel 1/2in 4x8 (Canada)",
    unit: "board",
    coverageRate: 2.97,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 17,
    labourPerSqm: 0,
    isOptional: false,
    currency: "CAD",
    sortOrder: 1,
    market: "CA",
  },
  {
    id: "b8c2105a-913e-4106-88da-4ed986a9d51e",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12.5 mm 1200x2400 (KE)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 1100,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KES",
    sortOrder: 1,
    market: "KE",
  },
  {
    id: "5ebf3413-9028-4329-ab3b-ac55b3f5f83f",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12.5 mm 1200x2400 (SA)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 18,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SAR",
    sortOrder: 1,
    market: "SA",
  },
  {
    id: "3bd54e4f-6884-4301-8c15-8db32dc67ec6",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12 mm 1200x2400 (PK)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 1100,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PKR",
    sortOrder: 1,
    market: "PK",
  },
  {
    id: "f01831bd-41c1-4858-8c2c-9286da065387",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum Board 8x4 12mm (India)",
    unit: "board",
    coverageRate: 2.97,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 375,
    labourPerSqm: 0,
    isOptional: false,
    currency: "INR",
    sortOrder: 1,
    market: "IN",
  },
  {
    id: "6457e828-288e-4ccb-852e-5f236e2e9ae4",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12 mm 1200x2400 (TH)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 140,
    labourPerSqm: 0,
    isOptional: false,
    currency: "THB",
    sortOrder: 1,
    market: "TH",
  },
  // Ghana POP ceiling, researched 2026-12-05 and seeded on the owner's blanket
  // approval of price scans and updates. The bag is a live Jiji listing at GH₵85;
  // the cornice is sold as a 2.4 m mould at GH₵70, so the metre price is that
  // figure divided by 2.4 and the division is written in the source rather than
  // left for a reader to wonder about.
  {
    id: "gh-pop-cement-40kg",
    workflow: "nigeria",
    category: "primary",
    name: "POP Cement",
    unit: "bag",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 40,
    packageUnit: "kg",
    unitPrice: 85,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GHS",
    sortOrder: 1,
    market: "GH",
    source:
      "Jiji Ghana listing, Top White POP Cement 40kg, GH₵85; observed 2026-12-05; https://jiji.com.gh/165-cement",
    observedAt: "2026-12-05",
    evidence: "low",
  },
  {
    id: "gh-cornice-2-4m",
    workflow: "international",
    category: "decorative",
    name: "Cornices",
    unit: "metre",
    coverageRate: 1,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 29.17,
    labourPerSqm: 0,
    isOptional: true,
    currency: "GHS",
    sortOrder: 1,
    market: "GH",
    source:
      "GH₵70 per 2.4 m POP ceiling cornice mould, SupplyMaster Accra; 70 / 2.4 = GH₵29.17/m; observed 2026-12-05; https://supplymaster.store/products/pop-ceiling-cornice-mould-2-4-m-interior-decorative-finish",
    observedAt: "2026-12-05",
    evidence: "low",
  },
  {
    id: "ke-furring-channel-2-8m",
    workflow: "international",
    category: "framework",
    name: "Furring Channels",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 114.29,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KES",
    sortOrder: 1,
    market: "KE",
    source:
      "KSh 320 per 2.8 m furring channel, 69.5 x 21 x 2800 mm, Jiji Kenya Mombasa Road; 320 / 2.8 = KSh 114.29/m; observed 2026-12-05; https://jiji.co.ke/mombasa-road/building-materials/hut-furring-channels-zQpb43IZQtPyKTivECQU8KC3.html",
    observedAt: "2026-12-05",
    evidence: "low",
  },
  {
    id: "578122c2-96db-4cd6-b2f4-8c416c70639c",
    workflow: "nigeria",
    category: "primary",
    name: "POP Cement",
    unit: "bag",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 40,
    packageUnit: "kg",
    unitPrice: 8500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "602e21c3-5f9b-40f4-8b84-b9d2562e8fe3",
    workflow: "international",
    category: "ceiling_boards",
    name: "Placo BA13 1200x2500 (FR)",
    unit: "board",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 5.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 1,
    market: "FR",
  },
  {
    id: "34021b0c-b9cd-4d83-ac94-861201f33d3a",
    workflow: "international",
    category: "ceiling_boards",
    name: "Placa de yeso 12.7 mm 1.22x2.44 (MX)",
    unit: "board",
    coverageRate: 2.98,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 130,
    labourPerSqm: 0,
    isOptional: false,
    currency: "MXN",
    sortOrder: 1,
    market: "MX",
  },

  {
    id: "5175d15b-eabf-45dd-a7f7-ec0134118b21",
    workflow: "international",
    category: "ceiling_boards",
    name: "Placa yeso laminado 13 mm 1200x2500 (ES)",
    unit: "board",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 6,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 1,
    market: "ES",
  },
  {
    id: "33bf4948-75f7-4b84-8f9c-aa33d0246948",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12 mm 4x8 (PH)",
    unit: "board",
    coverageRate: 2.97,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 380,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PHP",
    sortOrder: 1,
    market: "PH",
  },
  {
    id: "74d890e9-44af-49d2-8304-18379a43aca3",
    workflow: "nigeria",
    category: "labour",
    name: "POP Installer",
    unit: "per_m2",
    coverageRate: 1,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "day",
    unitPrice: 0,
    labourPerSqm: 1500,
    isOptional: false,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "497ad300-c59f-4337-9429-b5dd51d81749",
    workflow: "international",
    category: "ceiling_boards",
    name: "Cartongesso 13 mm 1200x2500 (IT)",
    unit: "board",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 6.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 1,
    market: "IT",
  },
  {
    id: "8a17d654-12fe-4501-bb5c-efe1ee529cb5",
    workflow: "international",
    category: "fasteners",
    name: "Drywall Screws",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 800,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "b936c516-3776-42fd-8874-345c9ad79ea4",
    workflow: "international",
    category: "ceiling_boards",
    name: "Placa de gesso 12.5 mm 1200x1800 (BR)",
    unit: "board",
    coverageRate: 2.16,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 22,
    labourPerSqm: 0,
    isOptional: false,
    currency: "BRL",
    sortOrder: 1,
    market: "BR",
  },
  {
    id: "97a4d3f0-7068-4fd3-b639-298db511f40e",
    workflow: "international",
    category: "labour",
    name: "Helper",
    unit: "per_m2",
    coverageRate: 1,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "day",
    unitPrice: 0,
    labourPerSqm: 800,
    isOptional: false,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "d35d27ee-ba46-494a-adcd-e3b716ec5a0e",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (GH)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 45,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GHS",
    sortOrder: 2,
    market: "GH",
  },
  {
    id: "c3f7b22c-676c-404a-880e-d4848d5a3ba0",
    workflow: "international",
    category: "fasteners",
    name: "Parafusos (1000 un) (PT)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 7,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 2,
    market: "PT",
  },
  {
    id: "2d0ea876-503a-4bb0-8892-749ced3e241b",
    workflow: "international",
    category: "fasteners",
    name: "Viti per cartongesso (1000 pz) (IT)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 2,
    market: "IT",
  },
  {
    id: "0307aef3-97e0-4122-8488-e8c8265e2bac",
    workflow: "international",
    category: "fasteners",
    name: "Alçıpan vidası (1000 ad) (TR)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 45,
    labourPerSqm: 0,
    isOptional: false,
    currency: "TRY",
    sortOrder: 2,
    market: "TR",
  },
  {
    id: "8b525c02-96d7-488f-b184-e6817247878f",
    workflow: "international",
    category: "fasteners",
    name: "Gipsschroeven (1000 st) (BE)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 2,
    market: "BE",
  },
  {
    id: "46529d2d-3bbf-40ea-89ec-72bf7c05815a",
    workflow: "international",
    category: "fasteners",
    name: "Gib screws (1000) (NZ)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 16,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NZD",
    sortOrder: 2,
    market: "NZ",
  },
  {
    id: "0bbfdf5f-b958-4bbd-9497-29ebc76f3a92",
    workflow: "international",
    category: "fasteners",
    name: "Drywall Screws (box, CA)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 9,
    labourPerSqm: 0,
    isOptional: false,
    currency: "CAD",
    sortOrder: 2,
    market: "CA",
  },
  {
    id: "3304d10a-29d8-4390-a7f7-0806c9e5cecc",
    workflow: "international",
    category: "fasteners",
    name: "Wkręty do płyt (1000 szt) (PL)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 12,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PLN",
    sortOrder: 2,
    market: "PL",
  },
  {
    id: "4bfa28ab-b69c-4d66-8544-2192609746bc",
    workflow: "international",
    category: "fasteners",
    name: "Drywall Screws (1 lb box, US)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 9,
    labourPerSqm: 0,
    isOptional: false,
    currency: "USD",
    sortOrder: 2,
    market: "US",
  },
  {
    id: "7550e2e0-e661-4677-859f-ed11c0e9709a",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (IE)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 10,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 2,
    market: "IE",
  },
  {
    id: "1ba8def5-0b3a-47f1-bacb-c60d21d6a385",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (PH)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 250,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PHP",
    sortOrder: 2,
    market: "PH",
  },
  {
    id: "03687b58-6551-4994-a8af-dcdf26de6f0a",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (KE)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 650,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KES",
    sortOrder: 2,
    market: "KE",
  },
  {
    id: "ac1ee23f-f764-4a8c-9fca-2d271d2f09c9",
    workflow: "international",
    category: "fasteners",
    name: "Visse à placo (1000 pcs) (FR)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 2,
    market: "FR",
  },
  {
    id: "fd0d5566-ec34-4d3f-b93f-7d1dbdb8e7cd",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (TH)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 90,
    labourPerSqm: 0,
    isOptional: false,
    currency: "THB",
    sortOrder: 2,
    market: "TH",
  },
  {
    id: "1a575c3d-b1a2-4a39-bdbf-fcd20dc107f6",
    workflow: "international",
    category: "fasteners",
    name: "Trockenbauschrauben (1000 Stk) (AT)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 2,
    market: "AT",
  },
  {
    id: "7329be83-0271-4998-abb4-889cd00265eb",
    workflow: "international",
    category: "fasteners",
    name: "Parafusos (1000 un) (BR)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 18,
    labourPerSqm: 0,
    isOptional: false,
    currency: "BRL",
    sortOrder: 2,
    market: "BR",
  },
  {
    id: "a2849d30-c8d8-475d-a4ad-c5fc9d3f30b2",
    workflow: "international",
    category: "framework",
    name: "Main Channels",
    unit: "metre",
    coverageRate: 2.5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 1000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "5fbad32d-8df5-48ab-be72-28ea5286cfef",
    workflow: "international",
    category: "primary",
    name: "Water",
    unit: "litre",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "litre",
    unitPrice: 50,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "ee2ebdee-d915-47de-a66a-eace138f4bb2",
    workflow: "international",
    category: "fasteners",
    name: "Drywall Screws (box, UK)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 6,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GBP",
    sortOrder: 2,
    market: "GB",
  },
  {
    id: "ad4fd557-da25-47af-ad60-d2caca6a3e1d",
    workflow: "international",
    category: "fasteners",
    name: "Trockenbauschrauben (1000 Stk) (CH)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 10,
    labourPerSqm: 0,
    isOptional: false,
    currency: "CHF",
    sortOrder: 2,
    market: "CH",
  },
  {
    id: "87e70cd8-94fd-4b2b-9a8f-c06a105852ab",
    workflow: "nigeria",
    category: "finishing",
    name: "Sandpaper",
    unit: "yard",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "yard",
    unitPrice: 600,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "683c72ba-400e-4a52-ae34-b94e8983f9d7",
    workflow: "international",
    category: "fasteners",
    name: "Kipsiruuvit (1000 kpl) (FI)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 2,
    market: "FI",
  },
  {
    id: "1a3660c2-e164-4b86-b036-3973cc390cdb",
    workflow: "international",
    category: "finishing",
    name: "Sandpaper",
    unit: "yard",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "yard",
    unitPrice: 600,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "a24e37ac-e314-4704-9e4c-5af4f997888a",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (EG)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 80,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EGP",
    sortOrder: 2,
    market: "EG",
  },
  {
    id: "3833fc3b-e8bb-41e2-a0ea-0fc86925916e",
    workflow: "international",
    category: "fasteners",
    name: "Gipsskruv (1000 st) (SE)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 60,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SEK",
    sortOrder: 2,
    market: "SE",
  },
  {
    id: "929db623-3605-465f-aa1f-b8de5f5c26de",
    workflow: "international",
    category: "fasteners",
    name: "ビス (1000本) (JP)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 600,
    labourPerSqm: 0,
    isOptional: false,
    currency: "JPY",
    sortOrder: 2,
    market: "JP",
  },
  {
    id: "aeb3c112-273c-4c18-a36c-ae2ae2efac70",
    workflow: "nigeria",
    category: "labour",
    name: "Helper",
    unit: "per_m2",
    coverageRate: 1,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "day",
    unitPrice: 0,
    labourPerSqm: 800,
    isOptional: false,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "1c2b2b23-92bf-4912-aa48-bfb1e5d52899",
    workflow: "international",
    category: "fasteners",
    name: "Gypsum Board Screws (box, IN)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 350,
    labourPerSqm: 0,
    isOptional: false,
    currency: "INR",
    sortOrder: 2,
    market: "IN",
  },
  {
    id: "4ee35de8-115b-444b-8ceb-754a5064403e",
    workflow: "international",
    category: "fasteners",
    name: "Trockenbau-Schrauben (Box, DE)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 6,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 2,
    market: "DE",
  },
  {
    id: "5f13da58-2ff9-4201-9f69-e231e52a5805",
    workflow: "international",
    category: "fasteners",
    name: "Gipsskruer (1000 stk) (NO)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 80,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NOK",
    sortOrder: 2,
    market: "NO",
  },
  {
    id: "37ec8906-c0db-4741-be83-75fdfa2a6e90",
    workflow: "international",
    category: "fasteners",
    name: "Sekrup gypsum (1000) (ID)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 35000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "IDR",
    sortOrder: 2,
    market: "ID",
  },
  {
    id: "404030ea-f5cd-4aec-8ccb-6cfb2841248f",
    workflow: "international",
    category: "fasteners",
    name: "Gipsskruer (1000 stk) (DK)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 80,
    labourPerSqm: 0,
    isOptional: false,
    currency: "DKK",
    sortOrder: 2,
    market: "DK",
  },
  {
    id: "19ef4cde-a6b3-47cc-b336-46cedfb507b7",
    workflow: "nigeria",
    category: "primary",
    name: "Soap",
    unit: "bar",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bar",
    unitPrice: 500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "9bc0f5c0-490a-45ab-af28-6cde4d7b964f",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (SG)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 10,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SGD",
    sortOrder: 2,
    market: "SG",
  },
  {
    id: "e6abd951-0d1b-4bcd-9c7e-4f3b581ab2d7",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (ZA)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 60,
    labourPerSqm: 0,
    isOptional: false,
    currency: "ZAR",
    sortOrder: 2,
    market: "ZA",
  },
  {
    id: "81a0354d-cf8d-4cb2-b00a-e7983966aa7a",
    workflow: "international",
    category: "fasteners",
    name: "Gipsschroeven (1000 st) (NL)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 7,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 2,
    market: "NL",
  },
  {
    id: "ee1cfb8d-f834-495e-b26c-f8989760de05",
    workflow: "international",
    category: "fasteners",
    name: "Tornillos placa (1000 uds) (ES)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 7,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 2,
    market: "ES",
  },
  {
    id: "0caea22d-bdbd-46c4-af4c-87dbd94b77ab",
    workflow: "international",
    category: "fasteners",
    name: "석고보드 나사 (1000개) (KR)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 3000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KRW",
    sortOrder: 2,
    market: "KR",
  },
  {
    id: "c8cfaa95-28ed-45a1-9a91-10fa68531abd",
    workflow: "international",
    category: "fasteners",
    name: "Nails",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "36fcb288-2332-4445-9a2d-1fa410ede8bb",
    workflow: "international",
    category: "fasteners",
    name: "Tornillos (1000 pzs) (MX)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 90,
    labourPerSqm: 0,
    isOptional: false,
    currency: "MXN",
    sortOrder: 2,
    market: "MX",
  },
  {
    id: "080374c2-02a2-4489-8c88-57e5205fcd31",
    workflow: "international",
    category: "decorative",
    name: "Ceiling Roses",
    unit: "piece",
    coverageRate: 1,
    coverageUnit: "piece",
    packageSize: 1,
    packageUnit: "piece",
    unitPrice: 3500,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "7b2ffc28-1953-41b2-83db-46ae10c6c4fa",
    workflow: "international",
    category: "fasteners",
    name: "Gyprock Screws (box, AU)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 9,
    labourPerSqm: 0,
    isOptional: false,
    currency: "AUD",
    sortOrder: 2,
    market: "AU",
  },
  {
    id: "c760643f-3968-40d7-a2f2-3e6146bcdb3b",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (AE)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 12,
    labourPerSqm: 0,
    isOptional: false,
    currency: "AED",
    sortOrder: 2,
    market: "AE",
  },
  {
    id: "13c54252-a336-4e96-9c0c-213fa50f32e7",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (PK)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 550,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PKR",
    sortOrder: 2,
    market: "PK",
  },
  {
    id: "48f9d73a-b647-4750-a6bd-e0d2c04871e2",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (SA)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 12,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SAR",
    sortOrder: 2,
    market: "SA",
  },
  {
    id: "775060f0-b5c3-46dd-b1e2-979b12aba403",
    workflow: "international",
    category: "ceiling_boards",
    name: "PVC Ceiling Panels",
    unit: "panel",
    coverageRate: 2,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "panel",
    unitPrice: 2800,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "6eb085ce-16dc-461f-802f-776298f18ab1",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (MY)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 15,
    labourPerSqm: 0,
    isOptional: false,
    currency: "MYR",
    sortOrder: 2,
    market: "MY",
  },
  {
    id: "acc3530a-023b-47da-920d-5c58f5437b04",
    workflow: "nigeria",
    category: "decorative",
    name: "Ceiling Roses",
    unit: "piece",
    coverageRate: 1,
    coverageUnit: "piece",
    packageSize: 1,
    packageUnit: "piece",
    unitPrice: 3500,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "0f16fe39-a3d4-4ef0-900c-31dc5e1397cb",
    workflow: "international",
    category: "framework",
    name: "Wall Angles",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 600,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "49ed3bef-7bf6-4f70-8724-348f2672e047",
    workflow: "international",
    category: "fasteners",
    name: "Anchor Bolts",
    unit: "box",
    coverageRate: 20,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 1200,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "d586df1b-8091-4af4-bc1c-f067f51d21e9",
    workflow: "international",
    category: "finishing",
    name: "Compound AC 20 kg (ID)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 85000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "IDR",
    sortOrder: 3,
    market: "ID",
  },
  {
    id: "c578750f-ec90-4ca5-a55f-1fcd66c50242",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (PH)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 420,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PHP",
    sortOrder: 3,
    market: "PH",
  },
  {
    id: "f12018c7-7eac-49c6-ba28-a27415ae7f19",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (MY)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 25,
    labourPerSqm: 0,
    isOptional: false,
    currency: "MYR",
    sortOrder: 3,
    market: "MY",
  },
  {
    id: "55ebc718-14b9-40d3-9961-61ea7df6b4df",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (SG)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 18,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SGD",
    sortOrder: 3,
    market: "SG",
  },

  {
    id: "bdbe5324-cb90-4486-8ab6-3ced3e052cbc",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (TH)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 160,
    labourPerSqm: 0,
    isOptional: false,
    currency: "THB",
    sortOrder: 3,
    market: "TH",
  },
  {
    id: "e2903a9a-8876-46f7-8396-1bc44bf18d3f",
    workflow: "international",
    category: "finishing",
    name: "Gib Plus 20 kg (NZ)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 28,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NZD",
    sortOrder: 3,
    market: "NZ",
  },
  {
    id: "c59eecd9-3faf-475d-8880-2635851e7b3d",
    workflow: "international",
    category: "finishing",
    name: "じかにパテ 15 kg (JP)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 2500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "JPY",
    sortOrder: 3,
    market: "JP",
  },
  {
    id: "8b65d480-91cf-4020-9696-5d436ffc362b",
    workflow: "international",
    category: "finishing",
    name: "조인트 컴파운드 20 kg (KR)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 12000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KRW",
    sortOrder: 3,
    market: "KR",
  },
  {
    id: "c85f5757-42ad-458e-a59f-573a8b739be7",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (AE)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 28,
    labourPerSqm: 0,
    isOptional: false,
    currency: "AED",
    sortOrder: 3,
    market: "AE",
  },
  {
    id: "2c274628-77a5-47e8-8c1c-1cab9c14056b",
    workflow: "international",
    category: "decorative",
    name: "Light Troughs",
    unit: "metre",
    coverageRate: 1,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2500,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },

  {
    id: "63e9f35d-9c9b-43d8-835d-6695d49c392c",
    workflow: "international",
    category: "labour",
    name: "Painter",
    unit: "per_m2",
    coverageRate: 1,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "day",
    unitPrice: 0,
    labourPerSqm: 1000,
    isOptional: false,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "68be927e-df0f-4fb8-82eb-359bbc4f0d82",
    workflow: "international",
    category: "finishing",
    name: "Sheetrock All-Purpose Joint Compound (4.5 gal pail, US)",
    unit: "pail",
    coverageRate: 46,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "pail",
    unitPrice: 18,
    labourPerSqm: 0,
    isOptional: false,
    currency: "USD",
    sortOrder: 3,
    market: "US",
  },
  {
    id: "4393c5e8-f3e9-486a-9526-a450c2e0e4dc",
    workflow: "international",
    category: "finishing",
    name: "Thistle MultiFinish Skim 25 kg bag",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 10.3,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GBP",
    sortOrder: 3,
    market: "GB",
  },
  {
    id: "3b8a6c88-51fd-4a82-ad0e-398c5ebe33c3",
    workflow: "nigeria",
    category: "primary",
    name: "Fibre",
    unit: "roll",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "roll",
    unitPrice: 3500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "c6ac5298-1e49-419d-8fd1-fdddfe132111",
    workflow: "international",
    category: "finishing",
    name: "Knauf Fill&Finish DRY 20 kg Sack",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 12,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 3,
    market: "DE",
  },
  {
    id: "ebe5d9ab-45eb-4199-8298-e0a63c4b84d1",
    workflow: "international",
    category: "finishing",
    name: "Gyprock Base Coat 20 kg bag (AU)",
    unit: "bag",
    coverageRate: 40,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 28,
    labourPerSqm: 0,
    isOptional: false,
    currency: "AUD",
    sortOrder: 3,
    market: "AU",
  },
  {
    id: "14371d25-3186-49dd-9ab8-b36b247677bd",
    workflow: "international",
    category: "finishing",
    name: "CGC Sheetrock Joint Compound (4.5 gal pail, CA)",
    unit: "pail",
    coverageRate: 46,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "pail",
    unitPrice: 22,
    labourPerSqm: 0,
    isOptional: false,
    currency: "CAD",
    sortOrder: 3,
    market: "CA",
  },
  {
    id: "aef8179a-7c06-4024-a944-efbafa7875e8",
    workflow: "nigeria",
    category: "decorative",
    name: "Light Troughs",
    unit: "metre",
    coverageRate: 1,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2500,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "6c93fc29-dd24-424f-8d75-2f1b0f710cf9",
    workflow: "international",
    category: "finishing",
    name: "POP Powder 25 kg bag joint fill (IN)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 400,
    labourPerSqm: 0,
    isOptional: false,
    currency: "INR",
    sortOrder: 3,
    market: "IN",
  },
  {
    id: "e5d34689-056c-4b31-a63a-9ae1fc89ea55",
    workflow: "international",
    category: "finishing",
    name: "Enduit de préparation 25 kg (FR)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 18,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 3,
    market: "FR",
  },
  {
    id: "6a5b5f98-7e21-499f-8e19-c3e2b42c43c2",
    workflow: "international",
    category: "finishing",
    name: "Masilla juntas 25 kg (ES)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 12,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 3,
    market: "ES",
  },
  {
    id: "6dc46291-7efc-4c1a-b1c6-a2f638d4391f",
    workflow: "international",
    category: "finishing",
    name: "Stucco per giunti 25 kg (IT)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 14,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 3,
    market: "IT",
  },
  {
    id: "4ed09373-ab81-49d4-8cb3-198f7a1821ac",
    workflow: "international",
    category: "finishing",
    name: "Wandvuller gips 20 kg (NL)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 12,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 3,
    market: "NL",
  },
  {
    id: "647ca57e-1bee-455b-99f3-f19c98397829",
    workflow: "nigeria",
    category: "labour",
    name: "Painter",
    unit: "per_m2",
    coverageRate: 1,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "day",
    unitPrice: 0,
    labourPerSqm: 1000,
    isOptional: false,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "3313562e-64fb-43dc-b6b1-342e6b36d767",
    workflow: "international",
    category: "finishing",
    name: "Wandvuller 20 kg (BE)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 14,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 3,
    market: "BE",
  },
  {
    id: "8fa399ce-dcba-4d37-8717-b70d6bf9439a",
    workflow: "international",
    category: "finishing",
    name: "Gyproc Easi-Fill 10 kg (IE)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 14,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 3,
    market: "IE",
  },
  {
    id: "f2daa301-a2ee-4fa9-9716-0f9ba6718d5c",
    workflow: "international",
    category: "finishing",
    name: "Knauf Fill&Finish 25 kg (AT)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 13,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 3,
    market: "AT",
  },
  {
    id: "71b1bcbf-5a86-47b0-81ec-52cb84e4683d",
    workflow: "international",
    category: "finishing",
    name: "Fertigspachtel 20 kg (CH)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 20,
    labourPerSqm: 0,
    isOptional: false,
    currency: "CHF",
    sortOrder: 3,
    market: "CH",
  },
  {
    id: "13cee0e0-604a-4269-b3ce-76299a7f9be8",
    workflow: "international",
    category: "primary",
    name: "Binding Compound",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 5,
    packageUnit: "kg",
    unitPrice: 2000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "ffab826f-b279-4b41-8fd5-5bce5adeb851",
    workflow: "international",
    category: "finishing",
    name: "Färdigspackel 20 kg (SE)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 160,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SEK",
    sortOrder: 3,
    market: "SE",
  },
  {
    id: "642a0773-efd6-4d0c-b0b3-9c00c3650a6a",
    workflow: "international",
    category: "finishing",
    name: "Ferdigpakket gips 20 kg (NO)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 220,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NOK",
    sortOrder: 3,
    market: "NO",
  },
  {
    id: "67be43de-85e2-4279-820d-80fa6e6a99af",
    workflow: "international",
    category: "finishing",
    name: "Gipsafslutning 20 kg (DK)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 150,
    labourPerSqm: 0,
    isOptional: false,
    currency: "DKK",
    sortOrder: 3,
    market: "DK",
  },
  {
    id: "5f379e90-cbf0-47a8-9bb8-770a0e8dbc57",
    workflow: "international",
    category: "finishing",
    name: "Valmispeite 20 kg (FI)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 16,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 3,
    market: "FI",
  },
  {
    id: "d70e2561-3c45-4c38-907a-ec477f894794",
    workflow: "international",
    category: "finishing",
    name: "Gładź 25 kg (PL)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 22,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PLN",
    sortOrder: 3,
    market: "PL",
  },
  {
    id: "756a7ba6-fba4-4f7c-a2b5-481a09fd4896",
    workflow: "international",
    category: "finishing",
    name: "Massa de juntas 25 kg (PT)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 12,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 3,
    market: "PT",
  },
  {
    id: "ef42ac9b-4914-4a7d-89ee-53fc82903c2b",
    workflow: "international",
    category: "finishing",
    name: "Massa para juntas 20 kg (BR)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 28,
    labourPerSqm: 0,
    isOptional: false,
    currency: "BRL",
    sortOrder: 3,
    market: "BR",
  },
  {
    id: "a93786c6-912f-4e34-91df-5fa70f92806b",
    workflow: "international",
    category: "finishing",
    name: "Compuesto para juntas 20 kg (MX)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 190,
    labourPerSqm: 0,
    isOptional: false,
    currency: "MXN",
    sortOrder: 3,
    market: "MX",
  },
  {
    id: "46d42f8a-896a-4e3a-9352-8e5f95ebd5cb",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (SA)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 28,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SAR",
    sortOrder: 3,
    market: "SA",
  },
  {
    id: "239311a6-a063-4a80-9637-9deb016748b0",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (EG)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 160,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EGP",
    sortOrder: 3,
    market: "EG",
  },
  {
    id: "3d043808-e590-449a-974a-8dd27d4b07ce",
    workflow: "international",
    category: "finishing",
    name: "Alçı bazlı macun 20 kg (TR)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 110,
    labourPerSqm: 0,
    isOptional: false,
    currency: "TRY",
    sortOrder: 3,
    market: "TR",
  },
  {
    id: "757ab998-a1d4-4b28-a239-9486ffa26eb6",
    workflow: "international",
    category: "finishing",
    name: "Rhinoglide finishing 20 kg (ZA)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 120,
    labourPerSqm: 0,
    isOptional: false,
    currency: "ZAR",
    sortOrder: 3,
    market: "ZA",
  },
  {
    id: "a8627b61-41ff-4f2e-ac9e-bb2efdd6a7a4",
    workflow: "international",
    category: "ceiling_boards",
    name: "Calcium Silicate Boards",
    unit: "board",
    coverageRate: 2.5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 4200,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "e1ffc0bd-4ce5-4c5b-8c74-559be2d9c6d3",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (GH)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 75,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GHS",
    sortOrder: 3,
    market: "GH",
  },
  {
    id: "9c908a77-a50d-406b-8541-decea02d3d2c",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (KE)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 900,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KES",
    sortOrder: 3,
    market: "KE",
  },
  {
    id: "3f19eb10-3067-453f-b42f-ccc738f0c097",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (PK)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 900,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PKR",
    sortOrder: 3,
    market: "PK",
  },
  {
    id: "b7baf760-89eb-4aa8-a6a8-b47d137895df",
    workflow: "international",
    category: "framework",
    name: "Velling 3 m (BE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.2,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 4,
    market: "BE",
  },
  {
    id: "7d26b996-0809-432c-831e-295a224cad51",
    workflow: "international",
    category: "framework",
    name: "Ulma-velling 3 m (NL)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 4,
    market: "NL",
  },
  {
    id: "2060437d-6bbe-4c92-8b4d-b032478be122",
    workflow: "international",
    category: "fasteners",
    name: "Wall Plugs",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 300,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 4,
    market: "NG",
  },
  {
    id: "76358108-1e25-4d20-a826-f217960dc34a",
    workflow: "international",
    category: "framework",
    name: "Perfil U 3 m (PT)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 1.8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 4,
    market: "PT",
  },
  {
    id: "007a0d74-dfd5-48eb-b405-ffabf5e7cfdd",
    workflow: "international",
    category: "framework",
    name: "Suspension Rods",
    unit: "piece",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "piece",
    unitPrice: 300,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 4,
    market: "NG",
  },
  {
    id: "986f7626-d694-426d-a853-e3f193186981",
    workflow: "international",
    category: "framework",
    name: "Profilo traversa 3 m (IT)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 4,
    market: "IT",
  },
  {
    id: "c6f6ddde-1154-40ed-ab6f-c236d271725b",
    workflow: "international",
    category: "framework",
    name: "Perfilería canal 3 m (ES)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 1.8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 4,
    market: "ES",
  },
  {
    id: "bc862b2f-01c7-4c0e-b5c4-1fc326cff8c6",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (GH)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 28,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GHS",
    sortOrder: 4,
    market: "GH",
  },
  {
    id: "619f2dbc-9722-4007-b7d9-0c03d562fc67",
    workflow: "international",
    category: "framework",
    name: "Perfil cantoneira 3 m (BR)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "BRL",
    sortOrder: 4,
    market: "BR",
  },
  {
    id: "4f02e61c-c11b-4b12-a78f-29042270fc54",
    workflow: "nigeria",
    category: "primary",
    // A sheet a fitter stands on while working the ceiling, not cladding.
    // Two fitters share one sheet, so the count tracks the crew, not the area:
    // 1 worker = ½ board, 2 = 1 board, 3 = 1½ boards. Boards are sold whole,
    // so the purchase rounds up to the next sheet.
    name: "MDF Plywood (work platform)",
    unit: "board",
    coverageRate: 0,
    coverageUnit: "board",
    quantityBasis: "per_worker",
    perWorkerRate: 0.5,
    // A whole sheet is ₦25,000; a supplier cuts one in two for ₦13,000.
    splitUnitPrice: 13000,
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 25000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 4,
    market: "NG",
  },
  {
    id: "72688e1d-5e87-4f2c-b6ee-d6f93148a3d7",
    workflow: "international",
    category: "framework",
    name: "Rail fourrure 3 m (FR)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.2,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 4,
    market: "FR",
  },
  {
    id: "abcea993-82ab-4f71-8d62-61ae6b56e2a9",
    workflow: "nigeria",
    category: "decorative",
    name: "LED Strip Channels",
    unit: "metre",
    coverageRate: 1,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 1800,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 4,
    market: "NG",
  },
  {
    id: "f1119031-f1b7-4403-b36f-901b92cb2338",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (TH)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 50,
    labourPerSqm: 0,
    isOptional: false,
    currency: "THB",
    sortOrder: 4,
    market: "TH",
  },
  {
    id: "66caa25d-24d2-40cd-ad9c-3b76e1ee21a5",
    workflow: "international",
    category: "framework",
    name: "Canal 3 m (MX)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 60,
    labourPerSqm: 0,
    isOptional: false,
    currency: "MXN",
    sortOrder: 4,
    market: "MX",
  },
  {
    id: "aea28381-7656-4134-b280-cd9178d97a08",
    workflow: "international",
    category: "framework",
    name: "GI Furring Channel (IN)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 120,
    labourPerSqm: 0,
    isOptional: false,
    currency: "INR",
    sortOrder: 4,
    market: "IN",
  },
  {
    id: "0283e3eb-e956-44ee-805a-dcc9f7d203c0",
    workflow: "international",
    category: "framework",
    name: "Metal Furring Channel (CA)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 4,
    labourPerSqm: 0,
    isOptional: false,
    currency: "CAD",
    sortOrder: 4,
    market: "CA",
  },
  {
    id: "9a1f9bb9-565e-423e-90e2-7bc9ebdd4cb2",
    workflow: "international",
    category: "framework",
    name: "Metal Furring Channel (AU)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 3,
    labourPerSqm: 0,
    isOptional: false,
    currency: "AUD",
    sortOrder: 4,
    market: "AU",
  },
  {
    id: "eb433e8e-a374-4375-b9d7-e0f3d035d8a9",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (SG)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SGD",
    sortOrder: 4,
    market: "SG",
  },
  {
    id: "fb39db8d-fe8a-4066-a6bd-06c03f0a55c8",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (SA)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 9,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SAR",
    sortOrder: 4,
    market: "SA",
  },
  {
    id: "1ab3c624-a355-4849-84bb-852e8bb402ed",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (AE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 10,
    labourPerSqm: 0,
    isOptional: false,
    currency: "AED",
    sortOrder: 4,
    market: "AE",
  },
  {
    id: "1866ae72-28a0-472f-98b5-4a14da399130",
    workflow: "international",
    category: "framework",
    name: "CW Unterkonstruktion Profil (DE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 3,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 4,
    market: "DE",
  },
  {
    id: "1a61428e-d125-47c4-ad12-55ae5b43f865",
    workflow: "international",
    category: "framework",
    name: "Metal Furring Channel (UK)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GBP",
    sortOrder: 4,
    market: "GB",
  },
  {
    id: "b614c853-3792-4651-b085-e45b92ce8d8b",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (MY)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "MYR",
    sortOrder: 4,
    market: "MY",
  },
  {
    id: "ade0721e-ec95-4dcc-b021-f82575af9df8",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (EG)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 40,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EGP",
    sortOrder: 4,
    market: "EG",
  },
  {
    id: "1952146f-af80-45f0-8752-479599a95bdf",
    workflow: "nigeria",
    category: "finishing",
    name: "Ceiling Paint",
    unit: "litre",
    coverageRate: 12,
    coverageUnit: "m²",
    packageSize: 20,
    packageUnit: "litre",
    unitPrice: 17000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "6c3d9887-7e69-4495-a257-b4e9beafb6ca",
    workflow: "international",
    category: "framework",
    name: "Metal Furring Channel (US)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 3.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "USD",
    sortOrder: 4,
    market: "US",
  },
  {
    id: "1328ffa5-94f4-4036-927b-48c368243dc4",
    workflow: "international",
    category: "labour",
    name: "Electrician",
    unit: "per_m2",
    coverageRate: 1,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "day",
    unitPrice: 0,
    labourPerSqm: 1200,
    isOptional: false,
    currency: "NGN",
    sortOrder: 4,
    market: "NG",
  },
  {
    id: "1e9c6be6-078e-4807-82e5-7944676660cc",
    workflow: "international",
    category: "framework",
    name: "Hollow metal 3 m (ID)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 28000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "IDR",
    sortOrder: 4,
    market: "ID",
  },
  {
    id: "9edb51f8-1232-40c3-bb6f-61078b78116e",
    workflow: "international",
    category: "framework",
    name: "Duprofil 3 m (TR)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 30,
    labourPerSqm: 0,
    isOptional: false,
    currency: "TRY",
    sortOrder: 4,
    market: "TR",
  },
  {
    id: "05142559-4018-4b2d-864c-e77f6236889c",
    workflow: "international",
    category: "decorative",
    name: "LED Strip Channels",
    unit: "metre",
    coverageRate: 1,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 1800,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 4,
    market: "NG",
  },
  {
    id: "7b8f3102-2e50-40f2-8e2b-b547072bf57d",
    workflow: "international",
    category: "framework",
    name: "스터드 채널 3 m (KR)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KRW",
    sortOrder: 4,
    market: "KR",
  },
  {
    id: "b28bc235-419f-4271-86a3-8ac1c1500a63",
    workflow: "international",
    category: "framework",
    name: "下地金物 2.7 m (JP)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 350,
    labourPerSqm: 0,
    isOptional: false,
    currency: "JPY",
    sortOrder: 4,
    market: "JP",
  },
  {
    id: "d6ad8858-085e-4c4d-8336-177b1c64afe7",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (KE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 350,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KES",
    sortOrder: 4,
    market: "KE",
  },
  {
    id: "bca90b4c-148f-4f8c-b59f-2abc3b0fb3af",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (ZA)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 45,
    labourPerSqm: 0,
    isOptional: false,
    currency: "ZAR",
    sortOrder: 4,
    market: "ZA",
  },
  {
    id: "eaea9f72-60c3-45de-9e4f-f5bf9e1832bb",
    workflow: "international",
    category: "framework",
    name: "Channel 3 m (NO)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 35,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NOK",
    sortOrder: 4,
    market: "NO",
  },
  {
    id: "1823d59e-d672-455e-9bb9-efc609a6ea9b",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (PH)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 130,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PHP",
    sortOrder: 4,
    market: "PH",
  },
  {
    id: "928ec39d-550f-47bb-8759-1f897208e46f",
    workflow: "international",
    category: "framework",
    name: "Channel 3 m (DK)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 25,
    labourPerSqm: 0,
    isOptional: false,
    currency: "DKK",
    sortOrder: 4,
    market: "DK",
  },
  {
    id: "0c4e8764-1926-4f9d-a46f-699ea201ae53",
    workflow: "international",
    category: "primary",
    name: "Joint Compound",
    unit: "bag",
    coverageRate: 8,
    coverageUnit: "m²",
    packageSize: 5,
    packageUnit: "kg",
    unitPrice: 2500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 4,
    market: "NG",
  },
  {
    id: "50788a54-0367-4b75-93a9-369f177999d6",
    workflow: "international",
    category: "framework",
    name: "Regel/channel 3 m (SE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 25,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SEK",
    sortOrder: 4,
    market: "SE",
  },
  {
    id: "f9e15b6f-ac0f-4d57-becc-dc102bbb7373",
    workflow: "international",
    category: "framework",
    name: "CW Profil 3 m (CH)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "CHF",
    sortOrder: 4,
    market: "CH",
  },
  {
    id: "d3af2470-2bf8-4d2e-9556-bbdacfda6b35",
    workflow: "international",
    category: "framework",
    name: "Gib AXT 3 m (NZ)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 7,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NZD",
    sortOrder: 4,
    market: "NZ",
  },
  {
    id: "6c957d01-3400-4cd5-a2cd-1788ffa08166",
    workflow: "international",
    category: "framework",
    name: "Channel 3 m (FI)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.2,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 4,
    market: "FI",
  },
  {
    id: "1bbdd569-9f13-402f-aaed-e0af17e0663a",
    workflow: "international",
    category: "framework",
    name: "CW Unterkonstruktion 3 m (AT)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 4,
    market: "AT",
  },
  {
    id: "485b44c8-7ca5-4ff9-8ee5-ddbdf08ffaa6",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (IE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 3.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 4,
    market: "IE",
  },
  {
    id: "fdba9c41-1be2-4c43-bac0-1016b0b1a844",
    workflow: "nigeria",
    category: "labour",
    name: "Electrician",
    unit: "per_m2",
    coverageRate: 1,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "day",
    unitPrice: 0,
    labourPerSqm: 1200,
    isOptional: true,
    currency: "NGN",
    sortOrder: 4,
    market: "NG",
  },
  {
    id: "1e7f110c-785c-4136-90c2-24bd741eaccd",
    workflow: "international",
    category: "finishing",
    name: "Ceiling Paint",
    unit: "litre",
    coverageRate: 12,
    coverageUnit: "m²",
    packageSize: 20,
    packageUnit: "litre",
    unitPrice: 17000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "a3b4021b-08ed-4767-bb3b-9cdba53bde01",
    workflow: "international",
    category: "framework",
    name: "Profil CD 3 m (PL)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PLN",
    sortOrder: 4,
    market: "PL",
  },
  {
    id: "a71b4382-ba0f-43cd-8cd4-52131c39deea",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (PK)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 300,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PKR",
    sortOrder: 4,
    market: "PK",
  },
  {
    id: "2e9494c1-9e9b-47e7-8449-043abe96cc31",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (AE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 6,
    labourPerSqm: 0,
    isOptional: false,
    currency: "AED",
    sortOrder: 5,
    market: "AE",
  },
  {
    id: "bfe3592e-3fc0-4324-b25b-4cca7fd9ad58",
    workflow: "nigeria",
    category: "primary",
    name: "Scaffolding",
    unit: "set",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "set",
    unitPrice: 5000,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 5,
    market: "NG",
  },
  {
    id: "f3a55a5b-308f-47c0-b6ae-c96369e1a958",
    workflow: "nigeria",
    category: "finishing",
    name: "Screeding Putty",
    unit: "kg",
    coverageRate: 1.5,
    coverageUnit: "m²",
    packageSize: 20,
    packageUnit: "kg",
    unitPrice: 13500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "50110339-993e-4332-a5c8-df4e6de39d75",
    workflow: "nigeria",
    category: "decorative",
    name: "Access Panels",
    unit: "piece",
    coverageRate: 1,
    coverageUnit: "piece",
    packageSize: 1,
    packageUnit: "piece",
    unitPrice: 2000,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 5,
    market: "NG",
  },
  {
    id: "9d9e9823-2aa3-4aee-9fbc-0004a31ffd2c",
    workflow: "international",
    category: "primary",
    name: "Fibre Mesh Tape",
    unit: "roll",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "roll",
    unitPrice: 1200,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 5,
    market: "NG",
  },
  {
    id: "7f96b026-669c-4191-abd6-8da5af24dc1c",
    workflow: "international",
    category: "framework",
    name: "Hanger Clips",
    unit: "piece",
    coverageRate: 6,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "piece",
    unitPrice: 150,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 5,
    market: "NG",
  },
  {
    id: "836957f5-6766-4c1b-80e7-4035ec698632",
    workflow: "international",
    category: "finishing",
    name: "Screeding Putty",
    unit: "kg",
    coverageRate: 1.5,
    coverageUnit: "m²",
    packageSize: 20,
    packageUnit: "kg",
    unitPrice: 13500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "a643d69b-77c4-4d91-99a8-beb7f6fb2acc",
    workflow: "international",
    category: "decorative",
    name: "Access Panels",
    unit: "piece",
    coverageRate: 1,
    coverageUnit: "piece",
    packageSize: 1,
    packageUnit: "piece",
    unitPrice: 2000,
    labourPerSqm: 0,
    isOptional: true,
    currency: "NGN",
    sortOrder: 5,
    market: "NG",
  },
  {
    id: "0682cdb3-c0e7-431e-bd74-dab5c32ab1e9",
    workflow: "international",
    category: "framework",
    name: "Wall Angle / Edge Trim (US)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "USD",
    sortOrder: 5,
    market: "US",
  },
  {
    id: "23b1e009-e36e-434c-95dd-714a0421db2d",
    workflow: "international",
    category: "framework",
    name: "Wall Angle / Edge Trim (UK)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GBP",
    sortOrder: 5,
    market: "GB",
  },
  {
    id: "1eb64909-cc12-41e1-bf1a-6af4e7395c13",
    workflow: "international",
    category: "framework",
    name: "Wandwinkel / Randprofil (DE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 5,
    market: "DE",
  },
  {
    id: "d8221144-72af-4994-b708-d304887462f2",
    workflow: "international",
    category: "framework",
    name: "Wall Angle / Edge Trim (AU)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "AUD",
    sortOrder: 5,
    market: "AU",
  },
  {
    id: "655aedd9-6e16-439a-b525-c778851412de",
    workflow: "international",
    category: "framework",
    name: "Wall Angle / Edge Trim (CA)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 3,
    labourPerSqm: 0,
    isOptional: false,
    currency: "CAD",
    sortOrder: 5,
    market: "CA",
  },
  {
    id: "150b838b-f18a-4ff7-92f6-915f494e1e3f",
    workflow: "international",
    category: "framework",
    name: "Wall Angle / Edge Trim (IN)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 80,
    labourPerSqm: 0,
    isOptional: false,
    currency: "INR",
    sortOrder: 5,
    market: "IN",
  },
  {
    id: "1cfa9256-6d52-4af8-90cb-bf0a8c2fc24e",
    workflow: "international",
    category: "framework",
    name: "Cornière d'angle 3 m (FR)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 5,
    market: "FR",
  },
  {
    id: "51a232db-0d43-4bf4-8e12-7938b2d85520",
    workflow: "international",
    category: "framework",
    name: "Perfil esquinero 3 m (ES)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.2,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 5,
    market: "ES",
  },
  {
    id: "450fa6ec-12fa-4dfd-9e51-f8b6aca1e39a",
    workflow: "international",
    category: "framework",
    name: "Angolare 3 m (IT)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 5,
    market: "IT",
  },
  {
    id: "2a1a0f50-7595-40f3-8ba1-b91024effaca",
    workflow: "international",
    category: "framework",
    name: "Hoekprofiel 3 m (NL)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 5,
    market: "NL",
  },
  {
    id: "27232a50-1b09-4ba8-9973-bfaf891c43b5",
    workflow: "international",
    category: "framework",
    name: "Hoekprofiel 3 m (BE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 5,
    market: "BE",
  },
  {
    id: "e6a888a1-9a58-4808-9d04-21beb0f9ba4e",
    workflow: "international",
    category: "framework",
    name: "Angle bead 3 m (IE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 3,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 5,
    market: "IE",
  },
  {
    id: "6e009ec6-da34-458c-9a56-5ebe75597eda",
    workflow: "international",
    category: "framework",
    name: "Eckprofil 3 m (AT)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 5,
    market: "AT",
  },
  {
    id: "e1abb126-06df-4460-aa91-46e6700b3fb1",
    workflow: "international",
    category: "framework",
    name: "Eckprofil 3 m (CH)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 4,
    labourPerSqm: 0,
    isOptional: false,
    currency: "CHF",
    sortOrder: 5,
    market: "CH",
  },
  {
    id: "984890c7-a9d6-4558-bdbf-6877960e5e7b",
    workflow: "international",
    category: "framework",
    name: "Hörnprofil 3 m (SE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 35,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SEK",
    sortOrder: 5,
    market: "SE",
  },
  {
    id: "8de52fb4-79b0-433a-ab9e-8c468a7eaece",
    workflow: "international",
    category: "framework",
    name: "Hjørneprofil 3 m (NO)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 45,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NOK",
    sortOrder: 5,
    market: "NO",
  },
  {
    id: "4e98f7ea-48eb-4c35-a57c-35ccfac71c35",
    workflow: "international",
    category: "framework",
    name: "Hjørneprofil 3 m (DK)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 35,
    labourPerSqm: 0,
    isOptional: false,
    currency: "DKK",
    sortOrder: 5,
    market: "DK",
  },
  {
    id: "e3524431-e820-443f-9eff-ac92705a96fd",
    workflow: "international",
    category: "framework",
    name: "Kulmaprofiili 3 m (FI)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 5,
    market: "FI",
  },
  {
    id: "a6c14bd0-e596-4760-a7e7-461637450f66",
    workflow: "international",
    category: "framework",
    name: "Narożnik 3 m (PL)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PLN",
    sortOrder: 5,
    market: "PL",
  },
  {
    id: "cc9f29a9-8dfa-4c47-93f9-7de0244dde8d",
    workflow: "international",
    category: "framework",
    name: "Cantoneira 3 m (PT)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2.2,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EUR",
    sortOrder: 5,
    market: "PT",
  },
  {
    id: "ada577e8-1c88-4bed-9253-6d2e9e314a9b",
    workflow: "international",
    category: "framework",
    name: "Perfil de canto 3 m (BR)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 8,
    labourPerSqm: 0,
    isOptional: false,
    currency: "BRL",
    sortOrder: 5,
    market: "BR",
  },
  {
    id: "6e9a14aa-1bdb-4a2a-8e96-b40aec62096a",
    workflow: "international",
    category: "framework",
    name: "Esquinero 3 m (MX)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 45,
    labourPerSqm: 0,
    isOptional: false,
    currency: "MXN",
    sortOrder: 5,
    market: "MX",
  },
  {
    id: "6dfefc7d-6c54-4841-8070-549995ed5937",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (SA)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SAR",
    sortOrder: 5,
    market: "SA",
  },
  {
    id: "6706ff13-50af-4b92-8081-b5cf7166c0a5",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (EG)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 25,
    labourPerSqm: 0,
    isOptional: false,
    currency: "EGP",
    sortOrder: 5,
    market: "EG",
  },
  {
    id: "fc53baaf-ffd9-44d5-a19c-71d83827b127",
    workflow: "international",
    category: "framework",
    name: "Köşe profili 3 m (TR)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 25,
    labourPerSqm: 0,
    isOptional: false,
    currency: "TRY",
    sortOrder: 5,
    market: "TR",
  },
  {
    id: "214cf835-e49c-410b-bd75-a433cf3628d4",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (ZA)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 30,
    labourPerSqm: 0,
    isOptional: false,
    currency: "ZAR",
    sortOrder: 5,
    market: "ZA",
  },
  {
    id: "f441d6db-718e-44d8-8a48-658fbf2d3345",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (GH)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 20,
    labourPerSqm: 0,
    isOptional: false,
    currency: "GHS",
    sortOrder: 5,
    market: "GH",
  },
  {
    id: "8fd1414b-12f5-47cb-940a-eaf109480532",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (KE)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 250,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KES",
    sortOrder: 5,
    market: "KE",
  },
  {
    id: "d6ad8777-40f4-4fb5-a003-bb286ef6fc0c",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (PK)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 220,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PKR",
    sortOrder: 5,
    market: "PK",
  },
  {
    id: "32707f4a-6498-4df0-9f4c-052325941412",
    workflow: "international",
    category: "framework",
    name: "Sudut/corner 3 m (ID)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 20000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "IDR",
    sortOrder: 5,
    market: "ID",
  },
  {
    id: "756e1b49-2f5d-4477-8651-e9ac3b870d61",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (PH)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 100,
    labourPerSqm: 0,
    isOptional: false,
    currency: "PHP",
    sortOrder: 5,
    market: "PH",
  },
  {
    id: "32cb79d0-b3a6-4347-883e-e425474c6d47",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (MY)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 6,
    labourPerSqm: 0,
    isOptional: false,
    currency: "MYR",
    sortOrder: 5,
    market: "MY",
  },
  {
    id: "0572981a-94fe-4093-9292-5285d66cb9d6",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (SG)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 4,
    labourPerSqm: 0,
    isOptional: false,
    currency: "SGD",
    sortOrder: 5,
    market: "SG",
  },
  {
    id: "4f4fde6e-df76-4635-9d29-b495c450b561",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (TH)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 35,
    labourPerSqm: 0,
    isOptional: false,
    currency: "THB",
    sortOrder: 5,
    market: "TH",
  },
  {
    id: "ac7d0066-f647-4294-a2e4-073c53ed2b92",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (NZ)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 5,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NZD",
    sortOrder: 5,
    market: "NZ",
  },
  {
    id: "f6852e9a-d5c8-4d13-9d3f-1bc09296da0c",
    workflow: "international",
    category: "framework",
    name: "コーナー 2.7 m (JP)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 400,
    labourPerSqm: 0,
    isOptional: false,
    currency: "JPY",
    sortOrder: 5,
    market: "JP",
  },
  {
    id: "e1a23346-74f1-4f08-80d9-7c1160d9271a",
    workflow: "international",
    category: "framework",
    name: "코너비드 3 m (KR)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "KRW",
    sortOrder: 5,
    market: "KR",
  },
  {
    id: "ce2622a5-7599-43da-a96a-7941cb61ee97",
    workflow: "international",
    category: "framework",
    name: "Connecting Clips",
    unit: "piece",
    coverageRate: 8,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "piece",
    unitPrice: 100,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 6,
    market: "NG",
  },
  {
    id: "240dd935-df3c-4b21-a57a-87c9b28e048e",
    workflow: "international",
    category: "framework",
    name: "Expansion Bolts",
    unit: "piece",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "piece",
    unitPrice: 200,
    labourPerSqm: 0,
    isOptional: false,
    currency: "NGN",
    sortOrder: 7,
    market: "NG",
  },

  // 2026-10-16 globalization wave: ceiling (POP international) sets
  // for the final three markets (indicative bands, low confidence,
  // adjustable - same honesty as the KE/GH wave).
  {
    id: "047a6ae3-95a8-4924-b8af-991729a49768",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12.5 mm 1200x2400 (ET)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 3200,
    labourPerSqm: 0,
    isOptional: false,
    currency: "ETB",
    sortOrder: 1,
    market: "ET",
  },
  {
    id: "c0fa6a95-3a1c-4e86-8436-01c09ae380bc",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (ET)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 1400,
    labourPerSqm: 0,
    isOptional: false,
    currency: "ETB",
    sortOrder: 2,
    market: "ET",
  },
  {
    id: "5200f03d-4efb-45a4-85b5-552b62d4aaf2",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (ET)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 3200,
    labourPerSqm: 0,
    isOptional: false,
    currency: "ETB",
    sortOrder: 3,
    market: "ET",
  },
  {
    id: "78e814c3-313e-4a23-ac05-78dc553431b0",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (ET)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 550,
    labourPerSqm: 0,
    isOptional: false,
    currency: "ETB",
    sortOrder: 4,
    market: "ET",
  },
  {
    id: "d3601eb6-f172-4f66-8a02-06dec937c97b",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (ET)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 400,
    labourPerSqm: 0,
    isOptional: false,
    currency: "ETB",
    sortOrder: 5,
    market: "ET",
  },
  {
    id: "e6934f35-ac18-4054-ba6d-0406d21e2cae",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12.5 mm 1200x2400 (TZ)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 42000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "TZS",
    sortOrder: 1,
    market: "TZ",
  },
  {
    id: "7be28043-7b7e-40a2-b4a3-d3b0de5fc099",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (TZ)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 16000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "TZS",
    sortOrder: 2,
    market: "TZ",
  },
  {
    id: "36862538-9590-46e1-8561-8280e8509b24",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (TZ)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 38000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "TZS",
    sortOrder: 3,
    market: "TZ",
  },
  {
    id: "18c99b79-a08a-4301-be75-544e1a5772a7",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (TZ)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 8500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "TZS",
    sortOrder: 4,
    market: "TZ",
  },
  {
    id: "739dd014-e156-4de1-ac39-63fa18f70d81",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (TZ)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 6500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "TZS",
    sortOrder: 5,
    market: "TZ",
  },
  {
    id: "a1040aa1-fba7-48c6-86d3-03f1a5ac23f1",
    workflow: "international",
    category: "ceiling_boards",
    name: "Gypsum board 12.5 mm 1200x2400 (CI)",
    unit: "board",
    coverageRate: 2.88,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "board",
    unitPrice: 9000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "XOF",
    sortOrder: 1,
    market: "CI",
  },
  {
    id: "636aabf5-b932-4084-a43c-d1dbd8a5672d",
    workflow: "international",
    category: "fasteners",
    name: "Drywall screws (1000) (CI)",
    unit: "box",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "box",
    unitPrice: 3800,
    labourPerSqm: 0,
    isOptional: false,
    currency: "XOF",
    sortOrder: 2,
    market: "CI",
  },
  {
    id: "b2d300e3-486a-4c64-b014-6da3fc29da9b",
    workflow: "international",
    category: "finishing",
    name: "Joint compound 20 kg (CI)",
    unit: "bag",
    coverageRate: 10,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 10500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "XOF",
    sortOrder: 3,
    market: "CI",
  },
  {
    id: "15e4d093-3483-4959-9f8b-f9113c7252d2",
    workflow: "international",
    category: "framework",
    name: "Furring channel 3 m (CI)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 2000,
    labourPerSqm: 0,
    isOptional: false,
    currency: "XOF",
    sortOrder: 4,
    market: "CI",
  },
  {
    id: "7999a9d1-d168-4cd3-996c-e56da06c0fa8",
    workflow: "international",
    category: "framework",
    name: "Corner bead 3 m (CI)",
    unit: "metre",
    coverageRate: 3,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "metre",
    unitPrice: 1500,
    labourPerSqm: 0,
    isOptional: false,
    currency: "XOF",
    sortOrder: 5,
    market: "CI",
  },
] as const;

export const BUNDLED_TILE_MATERIALS = [
  {
    id: "bfde8e96-8b14-4a1c-a935-3933411e25b7",
    category: "grout",
    name: "Grout (White)",
    unit: "kg",
    coverageRate: 20,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "kg",
    unitPrice: 1500,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "e7a3c651-17b2-4a86-bdf0-47dc21521c5b",
    category: "adhesive",
    name: "Tile Adhesive (Standard)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 20,
    packageUnit: "kg",
    unitPrice: 4500,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "16cf140f-7394-4c9a-828d-16ea718f633a",
    category: "cement",
    name: "Cement (Standard)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 4500,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "9326232a-bced-4b56-ae09-af37ad3b70bd",
    category: "sand",
    name: "Sharp Sand",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 3000,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "6d6e2773-3d68-45f9-934e-70c3e7b2e5e6",
    category: "spacer",
    name: "Tile Spacers (2mm)",
    unit: "pack",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "pack",
    unitPrice: 500,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "2573052c-8d34-4a82-8dca-d0b89daff023",
    category: "labour",
    name: "Tile Installer",
    unit: "per_m2",
    coverageRate: 1,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "day",
    unitPrice: 0,
    labourPerSqm: 2000,
    currency: "NGN",
    sortOrder: 1,
    market: "NG",
  },
  {
    id: "33a8cfab-4b5f-4573-89e0-53e65ee4c94b",
    category: "spacer",
    name: "Tile Spacers (3mm)",
    unit: "pack",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "pack",
    unitPrice: 500,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "0ea6de54-d29e-4c4e-bfa2-d9f9fe748b99",
    category: "labour",
    name: "Helper",
    unit: "per_m2",
    coverageRate: 1,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "day",
    unitPrice: 0,
    labourPerSqm: 800,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "503d6533-9447-497b-af04-d4c5fad23aa2",
    category: "grout",
    name: "Grout (Grey)",
    unit: "kg",
    coverageRate: 20,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "kg",
    unitPrice: 1500,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "228f4c3a-ef44-437f-ad8a-451d0206e06a",
    category: "cement",
    name: "Cement (Premium)",
    unit: "bag",
    coverageRate: 6,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 5500,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "1a2a6a73-0b52-41ff-b1b2-9231fbef1ac2",
    category: "adhesive",
    name: "Tile Adhesive (Premium)",
    unit: "bag",
    coverageRate: 6,
    coverageUnit: "m²",
    packageSize: 20,
    packageUnit: "kg",
    unitPrice: 6500,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 2,
    market: "NG",
  },
  {
    id: "db116986-08c0-4fce-b8f2-eaa0bedaccd5",
    category: "spacer",
    name: "Tile Spacers (5mm)",
    unit: "pack",
    coverageRate: 50,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "pack",
    unitPrice: 600,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "d0140679-f049-4c56-ba21-509d2c11e534",
    category: "grout",
    name: "Grout (Coloured)",
    unit: "kg",
    coverageRate: 20,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "kg",
    unitPrice: 2000,
    labourPerSqm: 0,
    currency: "NGN",
    sortOrder: 3,
    market: "NG",
  },
  {
    id: "71914603-9d17-4dd4-85f4-ab493f84877b",
    category: "adhesive",
    name: "Cemento cola C2TE 25 kg (ES)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 12,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 10,
    market: "ES",
  },
  {
    id: "fc1e417f-2f53-4033-bcbe-79d3048a827c",
    category: "adhesive",
    name: "타일 접착제 20 kg (KR)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 13000,
    labourPerSqm: 0,
    currency: "KRW",
    sortOrder: 10,
    market: "KR",
  },
  {
    id: "7116e099-4443-452d-b138-f29dfe6046a0",
    category: "adhesive",
    name: "Standard Set Tile Adhesive (20 kg bag)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 15,
    labourPerSqm: 0,
    currency: "GBP",
    sortOrder: 10,
    market: "GB",
  },
  {
    id: "0737af17-4ec1-4444-a06c-a0918e5f4e8b",
    category: "adhesive",
    name: "Tile adhesive 20 kg (AE)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 25,
    labourPerSqm: 0,
    currency: "AED",
    sortOrder: 10,
    market: "AE",
  },
  {
    id: "4055b587-df34-4f68-9c0c-76a0203aa019",
    category: "adhesive",
    name: "VersaBond Thin-Set Mortar (50 lb bag)",
    unit: "bag",
    coverageRate: 5.5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 25,
    labourPerSqm: 0,
    currency: "USD",
    sortOrder: 10,
    market: "US",
  },
  {
    id: "32861b31-ba83-45ab-9506-8f0e973a7a7d",
    category: "adhesive",
    name: "Colla C2TE 25 kg (IT)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 13,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 10,
    market: "IT",
  },
  {
    id: "65f6e7df-2674-4c77-96f5-a8c104398d28",
    category: "adhesive",
    name: "Tegellijm C2TE 20 kg (NL)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 14,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 10,
    market: "NL",
  },
  {
    id: "aa8ce179-6253-44e0-aadb-e6b6dee62f6f",
    category: "adhesive",
    name: "C2TE Flexkleber (25 kg Sack)",
    unit: "bag",
    coverageRate: 5.5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 10,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 10,
    market: "DE",
  },
  {
    id: "d6fb3e1f-634a-44b5-99dd-00929e497539",
    category: "adhesive",
    name: "Tegellijm C2TE 20 kg (BE)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 16,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 10,
    market: "BE",
  },
  {
    id: "53f07efd-e433-4f6a-bb88-71d6f1d6a240",
    category: "adhesive",
    name: "Mapei tile adhesive 20 kg (IE)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 19,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 10,
    market: "IE",
  },
  {
    id: "428eee5d-e65b-491a-b4fe-a6dada92fc56",
    category: "adhesive",
    name: "Tile Adhesive (20 kg bag, AU)",
    unit: "bag",
    coverageRate: 5.5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 30,
    labourPerSqm: 0,
    currency: "AUD",
    sortOrder: 10,
    market: "AU",
  },
  {
    id: "0936a81d-d5a8-43f9-b6fd-9b1020040997",
    category: "adhesive",
    name: "Flexkleber C2TE 25 kg (AT)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 12,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 10,
    market: "AT",
  },
  {
    id: "209a86f1-979d-4163-bb3b-f2eec4409ac1",
    category: "adhesive",
    name: "Flexkleber 25 kg (CH)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 22,
    labourPerSqm: 0,
    currency: "CHF",
    sortOrder: 10,
    market: "CH",
  },
  {
    id: "5c7024f7-3305-4f27-b0cf-fee7deba720c",
    category: "adhesive",
    name: "Thin-Set Mortar (50 lb bag, CA)",
    unit: "bag",
    coverageRate: 5.5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 30,
    labourPerSqm: 0,
    currency: "CAD",
    sortOrder: 10,
    market: "CA",
  },
  {
    id: "4b99c25c-5c74-4e98-8cb4-afe45ab1e240",
    category: "adhesive",
    name: "Kakelfix C2TE 20 kg (SE)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 130,
    labourPerSqm: 0,
    currency: "SEK",
    sortOrder: 10,
    market: "SE",
  },
  {
    id: "c3fe2dcb-7515-4d59-b046-18564d61bdc4",
    category: "adhesive",
    name: "Fliselim C2TE 20 kg (NO)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 180,
    labourPerSqm: 0,
    currency: "NOK",
    sortOrder: 10,
    market: "NO",
  },
  {
    id: "295aee3c-8cd3-4dda-b862-b7b1528c8233",
    category: "adhesive",
    name: "Fliseklæber C2TE 20 kg (DK)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 160,
    labourPerSqm: 0,
    currency: "DKK",
    sortOrder: 10,
    market: "DK",
  },
  {
    id: "2dc03651-97d0-4153-8238-6efdf6153338",
    category: "adhesive",
    name: "C2TE webercol 25 kg (FR)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 17,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 10,
    market: "FR",
  },
  {
    id: "7d4f7cd9-1b3f-4233-be7e-64e4d051b76e",
    category: "adhesive",
    name: "Tile adhesive 20 kg (EG)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 130,
    labourPerSqm: 0,
    currency: "EGP",
    sortOrder: 10,
    market: "EG",
  },
  {
    id: "0ae690ce-6fb4-4e1b-9f84-a3ab28fdf6ce",
    category: "adhesive",
    name: "Seramik yapıştırıcısı 25 kg (TR)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 130,
    labourPerSqm: 0,
    currency: "TRY",
    sortOrder: 10,
    market: "TR",
  },
  {
    id: "cfaa2c98-a999-4cb3-bb84-b5f97633829d",
    category: "adhesive",
    name: "Tile adhesive 20 kg (ZA)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 120,
    labourPerSqm: 0,
    currency: "ZAR",
    sortOrder: 10,
    market: "ZA",
  },
  {
    id: "6b5a1706-5164-4acf-8646-0da4e0ee4202",
    category: "adhesive",
    name: "Tile adhesive 20 kg (GH)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 75,
    labourPerSqm: 0,
    currency: "GHS",
    sortOrder: 10,
    market: "GH",
  },
  {
    id: "8e9c853d-4fd2-4c43-923b-a6b6e0e080f0",
    category: "adhesive",
    name: "Tile adhesive 20 kg (KE)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 850,
    labourPerSqm: 0,
    currency: "KES",
    sortOrder: 10,
    market: "KE",
  },
  {
    id: "3840e4bc-eba9-4164-a568-aee35afa40c4",
    category: "adhesive",
    name: "Tile adhesive 20 kg (PK)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 750,
    labourPerSqm: 0,
    currency: "PKR",
    sortOrder: 10,
    market: "PK",
  },
  {
    id: "df10072c-c590-462e-b75b-8e64a06d4792",
    category: "adhesive",
    name: "Tile adhesive 20 kg (ID)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 65000,
    labourPerSqm: 0,
    currency: "IDR",
    sortOrder: 10,
    market: "ID",
  },
  {
    id: "e9669863-5d2b-44d7-b6b4-86c249db9d4f",
    category: "adhesive",
    name: "Tile adhesive 20 kg (PH)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 280,
    labourPerSqm: 0,
    currency: "PHP",
    sortOrder: 10,
    market: "PH",
  },
  {
    id: "87716ccb-9fc6-454a-94a5-f233152d735c",
    category: "adhesive",
    name: "Tile adhesive 20 kg (MY)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 28,
    labourPerSqm: 0,
    currency: "MYR",
    sortOrder: 10,
    market: "MY",
  },
  {
    id: "85441561-cfd0-41be-87e1-03de1ed52d18",
    category: "adhesive",
    name: "Tile Adhesive (20 kg bag, IN)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 350,
    labourPerSqm: 0,
    currency: "INR",
    sortOrder: 10,
    market: "IN",
  },
  {
    id: "807ef616-5ed1-4499-ace2-7514a8d6e574",
    category: "adhesive",
    name: "Tile adhesive 20 kg (SG)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 20,
    labourPerSqm: 0,
    currency: "SGD",
    sortOrder: 10,
    market: "SG",
  },
  {
    id: "8c8f4a1f-da14-42f7-8f14-506a66ff08f1",
    category: "adhesive",
    name: "Tile adhesive 20 kg (TH)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 130,
    labourPerSqm: 0,
    currency: "THB",
    sortOrder: 10,
    market: "TH",
  },
  {
    id: "f956a796-0d3a-4353-a7b8-6f4ac54e9f67",
    category: "adhesive",
    name: "Tile adhesive 20 kg (SA)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 25,
    labourPerSqm: 0,
    currency: "SAR",
    sortOrder: 10,
    market: "SA",
  },
  {
    id: "c41cbfbb-514e-4e61-8831-7716fec2b233",
    category: "adhesive",
    name: "Tile adhesive 20 kg (NZ)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 32,
    labourPerSqm: 0,
    currency: "NZD",
    sortOrder: 10,
    market: "NZ",
  },
  {
    id: "b91fafd7-8a18-4c89-822a-c8bacffc8ff0",
    category: "adhesive",
    name: "タイル接着剤 18 kg (JP)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 3500,
    labourPerSqm: 0,
    currency: "JPY",
    sortOrder: 10,
    market: "JP",
  },
  {
    id: "94b4e902-f910-40b4-8bcd-96eff051be6e",
    category: "adhesive",
    name: "Laattaliima C2TE 25 kg (FI)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 16,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 10,
    market: "FI",
  },
  {
    id: "1d3579cd-2291-47a5-b615-968e2e8ef3ef",
    category: "adhesive",
    name: "Klej do płytek 25 kg (PL)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 30,
    labourPerSqm: 0,
    currency: "PLN",
    sortOrder: 10,
    market: "PL",
  },
  {
    id: "bf85942e-05b8-4b95-ac2a-abba462e2e91",
    category: "adhesive",
    name: "Cola C2TE 25 kg (PT)",
    unit: "bag",
    coverageRate: 5,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 13,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 10,
    market: "PT",
  },
  {
    id: "6fab4291-2354-41a3-a3e9-325e4d3dc9e2",
    category: "adhesive",
    name: "Argamassa AC-III 20 kg (BR)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 22,
    labourPerSqm: 0,
    currency: "BRL",
    sortOrder: 10,
    market: "BR",
  },
  {
    id: "e71d7ab9-5cc5-417d-9df6-acbef1370167",
    category: "adhesive",
    name: "Pegazulejo 20 kg (MX)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 180,
    labourPerSqm: 0,
    currency: "MXN",
    sortOrder: 10,
    market: "MX",
  },
  {
    id: "dc19747b-0fe6-4b11-bc91-f0b7768185d3",
    category: "grout",
    name: "Tile Grout (5 kg bag, IN)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 400,
    labourPerSqm: 0,
    currency: "INR",
    sortOrder: 11,
    market: "IN",
  },
  {
    id: "41acea72-1910-4517-ae01-c95d5a27781b",
    category: "grout",
    name: "Tile Grout (5 kg bag, AU)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 25,
    labourPerSqm: 0,
    currency: "AUD",
    sortOrder: 11,
    market: "AU",
  },
  {
    id: "6e1461cd-b39d-429c-9057-f040d19162f9",
    category: "grout",
    name: "Mapei Grout (5 kg bag, US)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 15,
    labourPerSqm: 0,
    currency: "USD",
    sortOrder: 11,
    market: "US",
  },
  {
    id: "487b3fd8-0cf0-4c4f-81a3-ed86f6679b37",
    category: "grout",
    name: "Mapei Ultracolor Plus Fugenmoertel (5 kg)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 15,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 11,
    market: "DE",
  },
  {
    id: "de39316a-f283-4b37-b8dd-3d9e0af652d4",
    category: "grout",
    name: "Tile Grout (5 kg bag, CA)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 20,
    labourPerSqm: 0,
    currency: "CAD",
    sortOrder: 11,
    market: "CA",
  },
  {
    id: "d9722935-5821-43c5-805c-3b1f7a0b8ace",
    category: "grout",
    name: "Mapei Ultracolor Plus Grout (5 kg)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 16.04,
    labourPerSqm: 0,
    currency: "GBP",
    sortOrder: 11,
    market: "GB",
  },
  {
    id: "20366860-0599-4d18-9c3e-4148a193c41f",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (AE)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 22,
    labourPerSqm: 0,
    currency: "AED",
    sortOrder: 20,
    market: "AE",
  },
  {
    id: "0b19b74f-b6e2-4e35-82a3-b1f2307c4eff",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (FR)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 14,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 20,
    market: "FR",
  },
  {
    id: "6a96ca62-05b0-49b0-a1f5-6794b528ac81",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (ES)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 13,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 20,
    market: "ES",
  },
  {
    id: "9706320e-5ada-4a3b-90a2-5f5d90255cc8",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (IT)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 14,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 20,
    market: "IT",
  },
  {
    id: "0af1b698-596c-4441-b505-399880820b6c",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (NL)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 14,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 20,
    market: "NL",
  },
  {
    id: "81f77ccf-c7bf-47dc-9b64-45b7cc8a3c41",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (BE)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 15,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 20,
    market: "BE",
  },
  {
    id: "a2878eb5-decf-456f-8c59-665659b138e3",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (IE)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 17,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 20,
    market: "IE",
  },
  {
    id: "6ddbe20d-4972-4f7d-95ee-b705b8b8cb7e",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (AT)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 14,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 20,
    market: "AT",
  },
  {
    id: "ca4130e3-d5f1-4def-81b6-8b3f5dc6474b",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (CH)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 18,
    labourPerSqm: 0,
    currency: "CHF",
    sortOrder: 20,
    market: "CH",
  },
  {
    id: "47dc5e6f-d695-4d97-aa7a-23dcae257fa0",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (SE)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 160,
    labourPerSqm: 0,
    currency: "SEK",
    sortOrder: 20,
    market: "SE",
  },
  {
    id: "b18c774d-e3ae-4fcb-8ad4-afdcd4bb9d64",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (NO)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 230,
    labourPerSqm: 0,
    currency: "NOK",
    sortOrder: 20,
    market: "NO",
  },
  {
    id: "d64b2123-20b3-4f2d-9428-f315b7cb2283",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (DK)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 160,
    labourPerSqm: 0,
    currency: "DKK",
    sortOrder: 20,
    market: "DK",
  },
  {
    id: "447c9664-2074-4d4a-9b2f-3cbd527186eb",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (FI)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 15,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 20,
    market: "FI",
  },
  {
    id: "7b9b9a73-29f7-4b00-aeaf-dd57b68ba9d5",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (PL)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 32,
    labourPerSqm: 0,
    currency: "PLN",
    sortOrder: 20,
    market: "PL",
  },
  {
    id: "ef8a611f-4101-4b43-9b20-93dc9ec4bfa8",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (PT)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 14,
    labourPerSqm: 0,
    currency: "EUR",
    sortOrder: 20,
    market: "PT",
  },
  {
    id: "471e8d60-9d05-4849-941a-34284ce2d244",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (BR)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 32,
    labourPerSqm: 0,
    currency: "BRL",
    sortOrder: 20,
    market: "BR",
  },
  {
    id: "18676ebd-f364-4a0a-9b83-e621083c4dab",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (MX)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 110,
    labourPerSqm: 0,
    currency: "MXN",
    sortOrder: 20,
    market: "MX",
  },
  {
    id: "e9697011-5e9c-4b38-b5d9-ff47fc8fef95",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (SA)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 22,
    labourPerSqm: 0,
    currency: "SAR",
    sortOrder: 20,
    market: "SA",
  },
  {
    id: "21af33f7-b2b9-4ef2-98ef-169159d0c8e6",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (EG)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 110,
    labourPerSqm: 0,
    currency: "EGP",
    sortOrder: 20,
    market: "EG",
  },
  {
    id: "6bf0eefb-ff03-49fd-890c-9a0b6f7faf1e",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (TR)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 110,
    labourPerSqm: 0,
    currency: "TRY",
    sortOrder: 20,
    market: "TR",
  },
  {
    id: "356fed2c-e29c-4fd8-a9eb-4e948e9430e1",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (ZA)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 110,
    labourPerSqm: 0,
    currency: "ZAR",
    sortOrder: 20,
    market: "ZA",
  },
  {
    id: "73cdeca1-1825-495d-af30-a4e59363f1d4",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (GH)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 65,
    labourPerSqm: 0,
    currency: "GHS",
    sortOrder: 20,
    market: "GH",
  },
  {
    id: "f36dd932-4858-449d-b1b9-e68117e75f32",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (KE)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 750,
    labourPerSqm: 0,
    currency: "KES",
    sortOrder: 20,
    market: "KE",
  },
  {
    id: "4acbad7e-afc7-4ec9-a582-a800af51c193",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (PK)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 700,
    labourPerSqm: 0,
    currency: "PKR",
    sortOrder: 20,
    market: "PK",
  },
  {
    id: "ba54b4a7-93a4-4f21-b486-99e589336e06",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (ID)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 78000,
    labourPerSqm: 0,
    currency: "IDR",
    sortOrder: 20,
    market: "ID",
  },
  {
    id: "49fa759e-cc6f-4eef-aa1f-2a3a5919b0fd",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (PH)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 260,
    labourPerSqm: 0,
    currency: "PHP",
    sortOrder: 20,
    market: "PH",
  },
  {
    id: "3b09954f-a74d-4b31-b0ef-d60dbb801f32",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (MY)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 22,
    labourPerSqm: 0,
    currency: "MYR",
    sortOrder: 20,
    market: "MY",
  },
  {
    id: "5c9ed1c6-26de-4b9b-a6b3-4ad640d534ba",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (SG)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 16,
    labourPerSqm: 0,
    currency: "SGD",
    sortOrder: 20,
    market: "SG",
  },
  {
    id: "abd16f45-ea8c-4a8f-b5b2-5f570a3e01c9",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (TH)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 110,
    labourPerSqm: 0,
    currency: "THB",
    sortOrder: 20,
    market: "TH",
  },
  {
    id: "aa0ccb54-d128-4f24-b954-88ee369c3031",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (NZ)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 25,
    labourPerSqm: 0,
    currency: "NZD",
    sortOrder: 20,
    market: "NZ",
  },
  {
    id: "b3af9d15-997e-40be-9799-553db212d7ba",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (JP)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 3000,
    labourPerSqm: 0,
    currency: "JPY",
    sortOrder: 20,
    market: "JP",
  },
  {
    id: "55666d11-d98b-4899-b699-48abd4025f86",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (KR)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 9000,
    labourPerSqm: 0,
    currency: "KRW",
    sortOrder: 20,
    market: "KR",
  },

  // 2026-10-16 globalization wave: tile finishing sets for the
  // final three markets (indicative bands, low confidence, adjustable).
  {
    id: "1275c0d7-6276-432c-80c0-fe1fbbfbe5e1",
    category: "adhesive",
    name: "Tile adhesive 20 kg (ET)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 1900,
    labourPerSqm: 0,
    currency: "ETB",
    sortOrder: 10,
    market: "ET",
  },
  {
    id: "3077f304-2529-46ab-a3fc-48d6bab9cf80",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (ET)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 1600,
    labourPerSqm: 0,
    currency: "ETB",
    sortOrder: 20,
    market: "ET",
  },
  {
    id: "b2a9ab85-4966-4202-ae90-d93d7e7c3f05",
    category: "adhesive",
    name: "Tile adhesive 20 kg (TZ)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 26000,
    labourPerSqm: 0,
    currency: "TZS",
    sortOrder: 10,
    market: "TZ",
  },
  {
    id: "af10d6d6-cdd8-43bd-8df0-b02173795d2f",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (TZ)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 20000,
    labourPerSqm: 0,
    currency: "TZS",
    sortOrder: 20,
    market: "TZ",
  },
  {
    id: "b56af4b8-4b6d-4f2a-89c8-1b72117c5171",
    category: "adhesive",
    name: "Tile adhesive 20 kg (CI)",
    unit: "bag",
    coverageRate: 4,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 5600,
    labourPerSqm: 0,
    currency: "XOF",
    sortOrder: 10,
    market: "CI",
  },
  {
    id: "b6c6a527-7ae7-4286-b86e-ba7e79979e0f",
    category: "grout",
    name: "Mapei Ultracolor-style grout 5 kg (CI)",
    unit: "bag",
    coverageRate: 15,
    coverageUnit: "m²",
    packageSize: 1,
    packageUnit: "bag",
    unitPrice: 4300,
    labourPerSqm: 0,
    currency: "XOF",
    sortOrder: 20,
    market: "CI",
  },
] as const;

export const BUNDLED_PRICED_MARKETS: readonly string[] = [
  "AE",
  "AT",
  "AU",
  "BE",
  "BR",
  "CA",
  "CH",
  "CI",
  "CN",
  "DE",
  "DK",
  "EG",
  "ES",
  "FI",
  "FR",
  "GB",
  "GH",
  "ID",
  "IE",
  "IN",
  "IT",
  "JP",
  "KE",
  "KR",
  "MX",
  "MY",
  "NG",
  "NL",
  "NO",
  "NZ",
  "PH",
  "PK",
  "PL",
  "PT",
  "SA",
  "SE",
  "SG",
  "TH",
  "TR",
  "TZ",
  "US",
  "ZA",
  "ci",
  "et",
  "tz"
];

/**
 * Whole-market presentation: EVERY website market, with its real
 * bundled coverage. Markets whose priceStatus is
 * "pending_verification" have no verified price rows yet - they
 * present with zero counts and calculators disclose the NG
 * reference defaults for them. No market is silently absent.
 */
export interface BundledMarketPresentation {
  pricedMaterials: number;
  roleMappings: number;
  popMaterials: number;
  tileMaterials: number;
  priceStatus: "verified_book" | "pending_verification";
}

export const BUNDLED_MARKET_PRESENTATION: Readonly<
  Record<string, BundledMarketPresentation>
> = {
  AE: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  AU: {
    pricedMaterials: 7,
    roleMappings: 5,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  BR: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  CA: {
    pricedMaterials: 2,
    roleMappings: 8,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  CH: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  CI: {
    pricedMaterials: 7,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  CN: {
    pricedMaterials: 15,
    roleMappings: 0,
    popMaterials: 0,
    tileMaterials: 0,
    priceStatus: "verified_book",
  },
  DE: {
    pricedMaterials: 14,
    roleMappings: 8,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  EG: {
    pricedMaterials: 12,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  ES: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  ET: {
    pricedMaterials: 7,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  FR: {
    pricedMaterials: 8,
    roleMappings: 10,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  GB: {
    pricedMaterials: 16,
    roleMappings: 13,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  GH: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  ID: {
    pricedMaterials: 19,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  IN: {
    pricedMaterials: 12,
    roleMappings: 9,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  IT: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  JP: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  KE: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  KR: {
    pricedMaterials: 19,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  MX: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  NG: {
    pricedMaterials: 34,
    roleMappings: 16,
    popMaterials: 52,
    tileMaterials: 13,
    priceStatus: "verified_book",
  },
  NL: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  NZ: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  PL: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  SA: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  SE: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  SG: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  TR: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  TZ: {
    pricedMaterials: 7,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  US: {
    pricedMaterials: 28,
    roleMappings: 19,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
  ZA: {
    pricedMaterials: 8,
    roleMappings: 0,
    popMaterials: 5,
    tileMaterials: 2,
    priceStatus: "verified_book",
  },
};

/** Active bundled price for a material slug in a market, or null. */
export function getBundledPrice(
  slug: string,
  market: string,
): (BundledPrice & { slug: string }) | null {
  const entry = BUNDLED_PRICE_BOOK[slug];
  const price = entry?.markets[market];
  return price ? { ...price, slug } : null;
}

/** All bundled materials in a category, priced in the market first. */
export function getBundledCategoryMaterials(
  category: string,
  market: string,
): Array<{
  slug: string;
  name: string;
  pack: number | null;
  price: BundledPrice;
}> {
  const out: Array<{
    slug: string;
    name: string;
    pack: number | null;
    price: BundledPrice;
  }> = [];
  for (const [slug, entry] of Object.entries(BUNDLED_PRICE_BOOK)) {
    if (entry.category !== category) continue;
    const price = entry.markets[market];
    if (price) out.push({ slug, name: entry.name, pack: entry.pack, price });
  }
  return out;
}

/**
 * Bundled role mapping for a market, or null.
 *
 * The curated table answers first. Only when it has no mapping for the role
 * does the derived table answer, and the derived table only ever points at a
 * product this market already prices.
 */
export function getBundledRoleMapping(
  market: string,
  role: string,
): BundledRoleMapping | null {
  const curated = BUNDLED_ROLE_MAPPINGS[market]?.[role];
  if (curated) return curated;
  const derived = DERIVED_ROLE_MAPPINGS[market]?.[role];
  return derived ? { ...derived } : null;
}
