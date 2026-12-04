/* eslint-disable react-refresh/only-export-components */
/**
 * FRELUX INTERNATIONAL ARCHITECTURE, Market Context Provider
 *
 * React context + hook for accessing the current market context.
 *
 * Defaults to Nigeria if not set or chosen.
 * Persists market and unit choices in localStorage for guests,
 * and synchronizes with Supabase user_market_preferences when authenticated.
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { detectMarketCode } from "./market-suggest";
import { getActiveDisplayCurrency } from "./fx-display";
import { getSupabase } from "@/lib/supabase-lazy";
import { useAuth } from "@/lib/auth";
import type {
  MarketProfile,
  ResolvedMarketContext,
  PreferredLengthUnit,
  PreferredAreaUnit,
} from "@/types/international";

// ============================================================
// STORAGE KEYS & DEFAULTS
// ============================================================

export const DEFAULT_MARKET_CODE = "NG";
export const MARKET_STORAGE_KEY = "frelux_market";
/**
 * Locales the interface actually renders. Every market's own language is
 * recorded separately, but claiming a language we cannot render is worse than
 * saying English: a Thai market declaring Thai while shipping English is a
 * false claim to a reader and to a crawler.
 */
export const UI_LOCALES = [
  "ar",
  "de",
  "es",
  "fr",
  "hi",
  "id",
  "ja",
  "nl",
  "pt",
  "ru",
  "sw",
  "zh",
] as const;

export function uiLocaleFor(language?: string | null): string {
  const base = String(language ?? "")
    .toLowerCase()
    .split("-")[0];
  return (UI_LOCALES as readonly string[]).includes(base) ? base : "en";
}

export const LENGTH_UNIT_STORAGE_KEY = "frelux_length_unit";
export const AREA_UNIT_STORAGE_KEY = "frelux_area_unit";

export function isMarketSupported(ctx: ResolvedMarketContext): boolean {
  return ctx.status === "active";
}

export const NIGERIA_DEFAULTS: ResolvedMarketContext = {
  marketCode: "NG",
  countryName: "Nigeria",
  currencyCode: "NGN",
  currencySymbol: "₦",
  measurementSystem: "mixed",
  defaultLengthUnit: "meters",
  defaultAreaUnit: "sqm",
  supportedLengthUnits: ["meters", "feet", "inches"],
  supportedAreaUnits: ["sqm", "sqft"],
  defaultLanguage: "en",
  localTerminology: {
    paint_bucket: "gallon (4 litres)",
    cement_bag: "50kg bag",
    white_cement_bag: "40kg bag",
    screeding_mix: "Plastering Sand + Cement",
    tile_carton: "carton",
    pop_bag: "25kg bag",
  },
  status: "active",
  profileVersion: "1.0.0",
};

export const BUILTIN_MARKET_PROFILES: MarketProfile[] = [
  {
    id: "profile-ng",
    country_code: "NG",
    country_name: "Nigeria",
    region: "West Africa",
    currency_code: "NGN",
    currency_symbol: "₦",
    currency_name: "Nigerian Naira",
    default_measurement_system: "mixed",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "gallon (4 litres)",
      cement_bag: "50kg bag",
      white_cement_bag: "40kg bag",
      screeding_mix: "Plastering Sand + Cement",
      tile_carton: "carton",
      pop_bag: "25kg bag",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 10,
    is_visible: true,
    admin_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-us",
    country_code: "US",
    country_name: "United States",
    region: "North America",
    currency_code: "USD",
    currency_symbol: "$",
    currency_name: "US Dollar",
    default_measurement_system: "imperial",
    supported_length_units: ["feet", "inches", "meters"],
    supported_area_units: ["sqft", "sqm"],
    default_length_unit: "feet",
    default_area_unit: "sqft",
    default_language: "en",
    local_terminology: {
      paint_bucket: "1 gal / 5 gal pail",
      cement_bag: "94lb bag",
      white_cement_bag: "94lb bag",
      screeding_mix: "Joint Compound / Sheetrock Skim Coat",
      tile_carton: "box",
      pop_bag: "drywall sheet (4x8)",
      // The US trades this market actually buys in. Without these the labels
      // fall back to bag-and-block vocabulary no American supplier quotes.
      drywall_sheet: "4x8 gypsum board",
      joint_compound: "joint compound (4.5 gal pail)",
      joint_tape: "paper joint tape (500 ft roll)",
      drywall_screw: "1-1/4 in drywall screws (1 lb box)",
      framing_lumber: "2x4 stud (8 ft)",
      shingle_bundle: "asphalt shingle bundle (3 per square)",
      underlayment_roll: "roofing underlayment (400 sqft roll)",
      roof_nail: "1-1/4 in roofing nails (coil)",
      cmu_block: "8x8x16 concrete masonry unit",
      mortar_bag: "80 lb mortar mix",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 20,
    is_visible: true,
    admin_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-gb",
    country_code: "GB",
    country_name: "United Kingdom",
    region: "Europe",
    currency_code: "GBP",
    currency_symbol: "£",
    currency_name: "British Pound",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "5L / 10L tub",
      cement_bag: "25kg bag",
      white_cement_bag: "25kg bag",
      screeding_mix: "Gyproc Easi-Fill / Plaster",
      tile_carton: "box",
      pop_bag: "plasterboard sheet",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 30,
    is_visible: true,
    admin_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-ca",
    country_code: "CA",
    country_name: "Canada",
    region: "North America",
    currency_code: "CAD",
    currency_symbol: "C$",
    currency_name: "Canadian Dollar",
    default_measurement_system: "imperial",
    supported_length_units: ["feet", "inches", "meters"],
    supported_area_units: ["sqft", "sqm"],
    default_length_unit: "feet",
    default_area_unit: "sqft",
    default_language: "en",
    local_terminology: {
      paint_bucket: "1 gal / 5 gal pail",
      cement_bag: "40kg / 88lb bag",
      white_cement_bag: "40kg bag",
      screeding_mix: "Drywall Joint Compound",
      tile_carton: "box",
      pop_bag: "drywall sheet",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 40,
    is_visible: true,
    admin_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-au",
    country_code: "AU",
    country_name: "Australia",
    region: "Oceania",
    currency_code: "AUD",
    currency_symbol: "A$",
    currency_name: "Australian Dollar",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "4L / 10L tin",
      cement_bag: "20kg bag",
      white_cement_bag: "20kg bag",
      screeding_mix: "Render / Basecoat Plaster",
      tile_carton: "box",
      pop_bag: "plasterboard sheet",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 50,
    is_visible: true,
    admin_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-de",
    country_code: "DE",
    country_name: "Germany",
    region: "Europe",
    currency_code: "EUR",
    currency_symbol: "€",
    currency_name: "Euro",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "de",
    local_terminology: {
      paint_bucket: "10L Eimer",
      cement_bag: "25kg Sack",
      white_cement_bag: "25kg Sack",
      screeding_mix: "Spachtelmasse",
      tile_carton: "Karton",
      pop_bag: "Gipskartonplatte",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 60,
    is_visible: true,
    admin_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-in",
    country_code: "IN",
    country_name: "India",
    region: "Asia",
    currency_code: "INR",
    currency_symbol: "₹",
    currency_name: "Indian Rupee",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "10L / 20L bucket",
      cement_bag: "50kg bag",
      white_cement_bag: "40kg / 50kg bag",
      screeding_mix: "Birla White WallCare Putty",
      tile_carton: "box",
      pop_bag: "25kg POP bag",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 70,
    is_visible: true,
    admin_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-gh",
    country_code: "GH",
    country_name: "Ghana",
    region: "West Africa",
    currency_code: "GHS",
    currency_symbol: "GH₵",
    currency_name: "Ghanaian Cedi",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "gallon (4.5 litres)",
      cement_bag: "42.5kg / 50kg bag",
      white_cement_bag: "40kg bag",
      screeding_mix: "Plastering Sand + Cement",
      tile_carton: "carton",
      pop_bag: "25kg bag",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 80,
    is_visible: true,
    admin_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-ke",
    country_code: "KE",
    country_name: "Kenya",
    region: "East Africa",
    currency_code: "KES",
    currency_symbol: "KSh",
    currency_name: "Kenyan Shilling",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "4L / 20L tin",
      cement_bag: "50kg bag",
      white_cement_bag: "40kg bag",
      screeding_mix: "Plaster & Wall Skim",
      tile_carton: "carton",
      pop_bag: "gypsum board sheet",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 90,
    is_visible: true,
    admin_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-za",
    country_code: "ZA",
    country_name: "South Africa",
    region: "Southern Africa",
    currency_code: "ZAR",
    currency_symbol: "R",
    currency_name: "South African Rand",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "5L / 20L bucket",
      cement_bag: "50kg bag",
      white_cement_bag: "40kg bag",
      screeding_mix: "Skim Plaster / Cretestone",
      tile_carton: "box",
      pop_bag: "rhinoboard ceiling sheet",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 100,
    is_visible: true,
    admin_notes: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    // Japan — registered 2026-10-13. Metric market, JPY, gypsum
    // plasterboard (910x1820/910x2420 local formats) + shikkui lime
    // finishes where used; tatami is NOT a fixed area unit (a tatami
    // mat varies by region ~1.5-1.8 m2) so area stays in sqm.
    id: "profile-jp",
    country_code: "JP",
    country_name: "Japan",
    region: "East Asia",
    currency_code: "JPY",
    currency_symbol: "¥",
    currency_name: "Japanese Yen",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "18L can",
      cement_bag: "25kg bag",
      white_cement_bag: "20kg bag",
      screeding_mix: "Plaster (sand + cement)",
      tile_carton: "box",
      pop_bag: "plasterboard sheet",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 110,
    is_visible: true,
    admin_notes:
      "Registered 2026-10-13 international expansion; metric, JPY, 1 tsubo = 3.306 m2 (display only).",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    // France — registered 2026-10-13. Metric, EUR, plaques de
    // plaster BA13, enduits de platre, parquet finishes.
    id: "profile-fr",
    country_code: "FR",
    country_name: "France",
    region: "Europe",
    currency_code: "EUR",
    currency_symbol: "€",
    currency_name: "Euro",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "fr",
    local_terminology: {
      paint_bucket: "pot 12L",
      cement_bag: "sac 25kg",
      white_cement_bag: "sac 25kg",
      screeding_mix: "Enduit de platre",
      tile_carton: "colis",
      pop_bag: "plaque de platre BA13",
    },
    status: "active",
    inherits_from: "DE",
    profile_version: "1.0.0",
    sort_order: 120,
    is_visible: true,
    admin_notes:
      "Registered 2026-10-13 international expansion; inherits EU plasterboard conventions from DE where unspecified.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    // Brazil — registered 2026-10-13. Metric, BRL, gesso ceilings,
    // argamassa colante + rejunte, massa corrida/acrilica.
    id: "profile-br",
    country_code: "BR",
    country_name: "Brazil",
    region: "South America",
    currency_code: "BRL",
    currency_symbol: "R$",
    currency_name: "Brazilian Real",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "pt",
    local_terminology: {
      paint_bucket: "lata 18L",
      cement_bag: "saco 50kg",
      white_cement_bag: "saco 40kg",
      screeding_mix: "Massa corrida / gesso",
      tile_carton: "caixa",
      pop_bag: "placa de gesso",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 130,
    is_visible: true,
    admin_notes:
      "Registered 2026-10-13 international expansion; metric, BRL, Portuguese terminology with English equivalents in UI.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    // Saudi Arabia — registered 2026-10-13. Metric, SAR, gypsum
    // board ceilings/drywall partitions, cement render, heat-
    // conscious exterior systems.
    id: "profile-sa",
    country_code: "SA",
    country_name: "Saudi Arabia",
    region: "Middle East",
    currency_code: "SAR",
    currency_symbol: "﷼",
    currency_name: "Saudi Riyal",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "ar",
    local_terminology: {
      paint_bucket: "bucket 18L",
      cement_bag: "50kg bag",
      white_cement_bag: "40kg bag",
      screeding_mix: "Gypsum plaster / cement render",
      tile_carton: "carton",
      pop_bag: "gypsum board sheet",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 140,
    is_visible: true,
    admin_notes:
      "Registered 2026-10-13 international expansion; metric, SAR, heat/exposure-aware exterior systems.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    // United Arab Emirates — registered 2026-10-13. Metric, AED,
    // suspended gypsum ceilings, partitions, wet-area waterproofing.
    id: "profile-ae",
    country_code: "AE",
    country_name: "United Arab Emirates",
    region: "Middle East",
    currency_code: "AED",
    currency_symbol: "د.إ",
    currency_name: "UAE Dirham",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "bucket 20L",
      cement_bag: "50kg bag",
      white_cement_bag: "40kg bag",
      screeding_mix: "Gypsum plaster / skim coat",
      tile_carton: "carton",
      pop_bag: "gypsum board sheet",
    },
    status: "active",
    inherits_from: "SA",
    profile_version: "1.0.0",
    sort_order: 150,
    is_visible: true,
    admin_notes:
      "Registered 2026-10-13 international expansion; metric, AED; inherits GCC conventions from SA where unspecified.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-cn",
    country_code: "CN",
    country_name: "China",
    region: "East Asia",
    currency_code: "CNY",
    currency_symbol: "¥",
    currency_name: "Chinese Yuan",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "zh",
    local_terminology: {
      paint_bucket: "18L drum (漆桶)",
      cement_bag: "50kg bag (水泥袋)",
      white_cement_bag: "40kg bag (白水泥)",
      screeding_mix: "Water-resistant wall putty (耐水腻子粉 20kg)",
      tile_carton: "box / carton (瓷砖箱)",
      pop_bag: "gypsum plasterboard (石膏板 1200x2400x9.5mm / 12mm)",
      waterproofing: "JS polymer waterproof coating (JS复合防水涂料 20kg)",
      tile_adhesive: "C1/C2 tile adhesive (瓷砖胶 20kg)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 160,
    is_visible: true,
    admin_notes:
      "Registered international market expansion: metric, CNY, GB standards, 20kg waterproof putty.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-id",
    country_code: "ID",
    country_name: "Indonesia",
    region: "Southeast Asia",
    currency_code: "IDR",
    currency_symbol: "Rp",
    currency_name: "Indonesian Rupiah",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "id",
    local_terminology: {
      paint_bucket: "pail 20kg (Pail cat)",
      cement_bag: "40kg / 50kg sak (Semen sak)",
      white_cement_bag: "40kg sak (Semen putih)",
      screeding_mix: "Semen instan acian / skim coat (Acian 40kg)",
      tile_carton: "dus (Dus keramik)",
      pop_bag: "papan gipsum (Papan gipsum 1200x2400x9mm)",
      waterproofing: "pelapis kedap air (Pelapis kedap air 20kg)",
      tile_adhesive: "perekat keramik (Semen perekat keramik 25kg)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 170,
    is_visible: true,
    admin_notes:
      "Registered international market expansion: metric, IDR, SNI standards, Mortar Utama/Jayaboard conventions.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-mx",
    country_code: "MX",
    country_name: "Mexico",
    region: "Americas",
    currency_code: "MXN",
    currency_symbol: "MX$",
    currency_name: "Mexican Peso",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "centimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "es",
    local_terminology: {
      paint_bucket: "cubeta 19L (Cubeta de pintura)",
      cement_bag: "50kg bulto (Bulto de cemento gris)",
      white_cement_bag: "50kg bulto (Bulto de cemento blanco)",
      screeding_mix: "Pasta para reboco / yeso / redimix (Bulto de pasta 20kg)",
      tile_carton: "caja (Caja de piso / azulejo)",
      pop_bag: "panel de yeso (Tablaroca / Panel Rey 1.22x2.44m x 12.7mm)",
      waterproofing: "impermeabilizante acrílico (Cubeta 19L)",
      tile_adhesive: "pegazulejo / adhesivo (Bulto 20kg)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 180,
    is_visible: true,
    admin_notes:
      "Registered international market expansion: metric, MXN, NOM standards, 19L cubetas and 50kg bultos.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-kr",
    country_code: "KR",
    country_name: "South Korea",
    region: "East Asia",
    currency_code: "KRW",
    currency_symbol: "₩",
    currency_name: "South Korean Won",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "ko",
    local_terminology: {
      paint_bucket: "18L pail (페인트 18L 말통)",
      cement_bag: "40kg bag (포대 시멘트 40kg)",
      white_cement_bag: "20kg / 40kg bag (백시멘트)",
      screeding_mix: "Remitar / handycoat putty (핸디코트 / 퍼티 25kg)",
      tile_carton: "box (타일 박스)",
      pop_bag: "gypsum board sheet (석고보드 900x1800x9.5mm / 12.5mm)",
      waterproofing: "polyurethane / cementitious waterproof (방수제 18L/20kg)",
      tile_adhesive: "tile bond / cement (타일 압착시멘트 20kg)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 190,
    is_visible: true,
    admin_notes:
      "Registered international market expansion: metric, KRW, KS standards, 900x1800mm sheets and 18L pails.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-it",
    country_code: "IT",
    country_name: "Italy",
    region: "Europe",
    currency_code: "EUR",
    currency_symbol: "€",
    currency_name: "Euro",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "it",
    local_terminology: {
      paint_bucket: "latta 14L / 15L (Secchio pittura)",
      cement_bag: "25kg sacco (Sacco cemento 32.5 / 42.5)",
      white_cement_bag: "25kg sacco (Sacco cemento bianco)",
      screeding_mix:
        "Intonaco / rasante per finitura (Rasante a gesso/cemento 25kg)",
      tile_carton: "scatola / collo (Scatola piastrelle)",
      pop_bag: "lastra cartongesso (Lastra cartongesso 1200x2000/2500x12.5mm)",
      waterproofing: "guaina liquida elastometrica (Fusto 20kg)",
      tile_adhesive: "colla per piastrelle C2TE (Sacco 25kg)",
    },
    status: "active",
    inherits_from: "DE",
    profile_version: "1.0.0",
    sort_order: 200,
    is_visible: true,
    admin_notes:
      "Registered international market expansion: metric, EUR, UNI EN standards, 25kg sacks, cartongesso.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-et",
    country_code: "ET",
    country_name: "Ethiopia",
    region: "East Africa",
    currency_code: "ETB",
    currency_symbol: "Br",
    currency_name: "Ethiopian Birr",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "4L tin / 20L bucket",
      cement_bag: "50kg bag",
      white_cement_bag: "50kg bag",
      screeding_mix: "cement-sand plaster",
      tile_carton: "carton",
      pop_bag: "25kg gypsum bag",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 210,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-eg",
    country_code: "EG",
    country_name: "Egypt",
    region: "North Africa",
    currency_code: "EGP",
    currency_symbol: "E£",
    currency_name: "Egyptian Pound",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "4L tin / 20L bucket",
      cement_bag: "50kg bag",
      white_cement_bag: "50kg bag",
      screeding_mix: "cement-sand plaster",
      tile_carton: "carton",
      pop_bag: "25kg gypsum bag",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 220,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-tz",
    country_code: "TZ",
    country_name: "Tanzania",
    region: "East Africa",
    currency_code: "TZS",
    currency_symbol: "TSh",
    currency_name: "Tanzanian Shilling",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "4L tin / 20L bucket",
      cement_bag: "50kg bag",
      white_cement_bag: "50kg bag",
      screeding_mix: "cement-sand plaster",
      tile_carton: "carton",
      pop_bag: "25kg gypsum bag",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 230,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-ci",
    country_code: "CI",
    country_name: "Côte d'Ivoire",
    region: "West Africa",
    currency_code: "XOF",
    currency_symbol: "CFA",
    currency_name: "West African CFA Franc",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "5L pot / 20L bucket",
      cement_bag: "50kg bag",
      white_cement_bag: "50kg bag",
      screeding_mix: "cement-sand plaster",
      tile_carton: "carton",
      pop_bag: "25kg gypsum bag",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 240,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-es",
    country_code: "ES",
    country_name: "Spain",
    region: "Europe",
    currency_code: "EUR",
    currency_symbol: "€",
    currency_name: "Euro",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "lata 4L / cubeta 15L",
      cement_bag: "saco 35kg",
      white_cement_bag: "saco 25kg",
      screeding_mix: "mortero de yeso / enlucido",
      tile_carton: "caja",
      pop_bag: "placa de yeso laminado",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 250,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-nl",
    country_code: "NL",
    country_name: "Netherlands",
    region: "Europe",
    currency_code: "EUR",
    currency_symbol: "€",
    currency_name: "Euro",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "emmer 10L / blik 2,5L",
      cement_bag: "zak 25kg",
      white_cement_bag: "zak 25kg",
      screeding_mix: "stucwerk / pleister",
      tile_carton: "doos",
      pop_bag: "gipsplaat 1200x2600x12,5mm",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 260,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-pl",
    country_code: "PL",
    country_name: "Poland",
    region: "Europe",
    currency_code: "PLN",
    currency_symbol: "zł",
    currency_name: "Polish Złoty",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "wiadro 10L / puszka 4L",
      cement_bag: "worek 25kg",
      white_cement_bag: "worek 25kg",
      screeding_mix: "tynk gipsowy",
      tile_carton: "karton",
      pop_bag: "płyta gipsowo-kartonowa",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 270,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-se",
    country_code: "SE",
    country_name: "Sweden",
    region: "Europe",
    currency_code: "SEK",
    currency_symbol: "kr",
    currency_name: "Swedish Krona",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "hink 10L / burk 3L",
      cement_bag: "säck 25kg",
      white_cement_bag: "säck 25kg",
      screeding_mix: "spackel / gips",
      tile_carton: "kartong",
      pop_bag: "gipsplatta 1200x2400x13mm",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 280,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-ch",
    country_code: "CH",
    country_name: "Switzerland",
    region: "Europe",
    currency_code: "CHF",
    currency_symbol: "CHF",
    currency_name: "Swiss Franc",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "Eimer 10L / Gebinde 5L",
      cement_bag: "Sack 25kg",
      white_cement_bag: "Sack 25kg",
      screeding_mix: "Gips / Glattputz",
      tile_carton: "Karton",
      pop_bag: "Gipsplatte 1200x2500x12,5mm",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 290,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-sg",
    country_code: "SG",
    country_name: "Singapore",
    region: "Southeast Asia",
    currency_code: "SGD",
    currency_symbol: "S$",
    currency_name: "Singapore Dollar",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "5L tin / 20L pail",
      cement_bag: "50kg bag",
      white_cement_bag: "50kg bag",
      screeding_mix: "cement-sand screed",
      tile_carton: "carton",
      pop_bag: "25kg gypsum bag",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 300,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-tr",
    country_code: "TR",
    country_name: "Türkiye",
    region: "Middle East",
    currency_code: "TRY",
    currency_symbol: "₺",
    currency_name: "Turkish Lira",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "kova 15L / kutu 2,5L",
      cement_bag: "çuval 50kg",
      white_cement_bag: "çuval 50kg",
      screeding_mix: "sıva (çimento-alçı)",
      tile_carton: "kol",
      pop_bag: "alçıpan 1200x2500x12,5mm",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 310,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-nz",
    country_code: "NZ",
    country_name: "New Zealand",
    region: "Oceania",
    currency_code: "NZD",
    currency_symbol: "NZ$",
    currency_name: "New Zealand Dollar",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "10L pail / 4L can",
      cement_bag: "40kg bag",
      white_cement_bag: "40kg bag",
      screeding_mix: "plaster / gib stopping",
      tile_carton: "carton",
      pop_bag: "GIB sheet 1200x2400x10mm",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 320,
    is_visible: true,
    admin_notes:
      "Template globalization expansion (2026-10-16): community-priced market with metric defaults; material prices are market-sourced, never invented.",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const PROVISIONAL_MARKET_PROFILES: MarketProfile[] = [
  {
    id: "profile-at",
    country_code: "AT",
    country_name: "Austria",
    region: "Europe",
    currency_code: "EUR",
    currency_symbol: "€",
    currency_name: "Euro",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "centimeters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "de",
    local_terminology: {
      paint_bucket: "10L / 15L Gebinde",
      cement_bag: "25kg Sack (ÖNORM EN 197-1)",
      white_cement_bag: "25kg Sack",
      screeding_mix: "Fließestrich / Zementestrich CT-C25-F4",
      tile_carton: "Karton / m²",
      pop_bag: "Gipskartonplatte (Rigips / Knauf 12.5mm)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 330,
    is_visible: true,
    admin_notes:
      "Provisional profile for Austrian construction market (ÖNORM B 2206 / B 3350)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-be",
    country_code: "BE",
    country_name: "Belgium",
    region: "Europe",
    currency_code: "EUR",
    currency_symbol: "€",
    currency_name: "Euro",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "centimeters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "nl",
    local_terminology: {
      paint_bucket: "10L / 12L pot",
      cement_bag: "25kg zak (NBN EN 197-1)",
      white_cement_bag: "25kg zak",
      screeding_mix: "Chape / Dekvloermortel",
      tile_carton: "doos / boite",
      pop_bag: "Gyproc plaat (12.5mm)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 340,
    is_visible: true,
    admin_notes:
      "Provisional profile for Belgian construction market (NBN B 24-401 / STS 22)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-dk",
    country_code: "DK",
    country_name: "Denmark",
    region: "Europe",
    currency_code: "DKK",
    currency_symbol: "kr",
    currency_name: "Danish Krone",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "da",
    local_terminology: {
      paint_bucket: "10L spand",
      cement_bag: "25kg sæk (DS/EN 197-1)",
      white_cement_bag: "25kg sæk",
      screeding_mix: "Slidlag / Gulvafretning",
      tile_carton: "kasse",
      pop_bag: "Gipsplade (Knauf/Gyproc 13mm)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 350,
    is_visible: true,
    admin_notes:
      "Provisional profile for Danish construction market (BR18 / DS/INF 167)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-fi",
    country_code: "FI",
    country_name: "Finland",
    region: "Europe",
    currency_code: "EUR",
    currency_symbol: "€",
    currency_name: "Euro",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "fi",
    local_terminology: {
      paint_bucket: "9L / 10L astia",
      cement_bag: "25kg säkki (SFS-EN 197-1)",
      white_cement_bag: "25kg säkki",
      screeding_mix: "Lattiatasoite / Maakostea betoni",
      tile_carton: "laattapaketti",
      pop_bag: "Kipsilevy (Gyproc GN 13)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 360,
    is_visible: true,
    admin_notes:
      "Provisional profile for Finnish construction market (RakMK / SFS 7001)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-ie",
    country_code: "IE",
    country_name: "Ireland",
    region: "Europe",
    currency_code: "EUR",
    currency_symbol: "€",
    currency_name: "Euro",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "millimeters", "feet"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "10L / 5L tub",
      cement_bag: "25kg bag (I.S. EN 197-1 / CEM II)",
      white_cement_bag: "25kg bag",
      screeding_mix: "Sand-cement screed (1:4) / Liquid screed",
      tile_carton: "box",
      pop_bag: "Plasterboard (Gyproc 12.5mm slab)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 370,
    is_visible: true,
    admin_notes:
      "Provisional profile for Irish construction market (TGD Part A / S.R. 325)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-my",
    country_code: "MY",
    country_name: "Malaysia",
    region: "Asia & Oceania",
    currency_code: "MYR",
    currency_symbol: "RM",
    currency_name: "Malaysian Ringgit",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "millimeters", "feet"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "18L / 20L tin",
      cement_bag: "50kg bag (MS EN 197-1 CEM I/II)",
      white_cement_bag: "40kg / 50kg bag",
      screeding_mix: "Cement sand floor screed",
      tile_carton: "box",
      pop_bag: "Plasterboard / Gypsum board (9.5mm / 12mm)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 380,
    is_visible: true,
    admin_notes:
      "Provisional profile for Malaysian construction market (UBBL 1984 / MS 1933)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-no",
    country_code: "NO",
    country_name: "Norway",
    region: "Europe",
    currency_code: "NOK",
    currency_symbol: "kr",
    currency_name: "Norwegian Krone",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "no",
    local_terminology: {
      paint_bucket: "10L spann",
      cement_bag: "25kg sekk (NS-EN 197-1 Norcem)",
      white_cement_bag: "25kg sekk",
      screeding_mix: "Støpemørtel / Avrettingsmasse",
      tile_carton: "fliseske",
      pop_bag: "Gipsplate (Norgips standard 12.5mm)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 390,
    is_visible: true,
    admin_notes:
      "Provisional profile for Norwegian construction market (TEK17 / NS 3420)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-ph",
    country_code: "PH",
    country_name: "Philippines",
    region: "Asia & Oceania",
    currency_code: "PHP",
    currency_symbol: "₱",
    currency_name: "Philippine Peso",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "en",
    local_terminology: {
      paint_bucket: "16L pail / 4L gallon",
      cement_bag: "40kg bag (PNS 07 / ASTM C150 Type 1)",
      white_cement_bag: "40kg bag",
      screeding_mix: "Cement topping / Skim coat plaster",
      tile_carton: "box",
      pop_bag: "Gypsum board sheet (4x8 ft 9mm/12mm)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 400,
    is_visible: true,
    admin_notes:
      "Provisional profile for Philippine construction market (NSCP 2015 / NBCP PD 1096)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-pk",
    country_code: "PK",
    country_name: "Pakistan",
    region: "Asia & Oceania",
    currency_code: "PKR",
    currency_symbol: "₨",
    currency_name: "Pakistani Rupee",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "feet", "inches"],
    supported_area_units: ["sqm", "sqft"],
    default_length_unit: "meters",
    default_area_unit: "sqft",
    default_language: "en",
    local_terminology: {
      paint_bucket: "16L / 4L drum",
      cement_bag: "50kg bag (PS 232 / OPC 43)",
      white_cement_bag: "40kg bag",
      screeding_mix: "Cement sand floor topping (1:2:4)",
      tile_carton: "box",
      pop_bag: "POP bag (40kg) / Gypsum sheet",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 410,
    is_visible: true,
    admin_notes:
      "Provisional profile for Pakistani construction market (BCP 2007 / MES Specifications)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-pt",
    country_code: "PT",
    country_name: "Portugal",
    region: "Europe",
    currency_code: "EUR",
    currency_symbol: "€",
    currency_name: "Euro",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "centimeters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "pt",
    local_terminology: {
      paint_bucket: "15L lata / balde",
      cement_bag: "25kg saco (NP EN 197-1)",
      white_cement_bag: "25kg saco",
      screeding_mix: "Betonilha de cimento (traço 1:4)",
      tile_carton: "caixa",
      pop_bag: "Placa de gesso cartonado (Pladur 13mm)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 420,
    is_visible: true,
    admin_notes:
      "Provisional profile for Portuguese construction market (RGEU / LNEC E 464)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: "profile-th",
    country_code: "TH",
    country_name: "Thailand",
    region: "Asia & Oceania",
    currency_code: "THB",
    currency_symbol: "฿",
    currency_name: "Thai Baht",
    default_measurement_system: "metric",
    supported_length_units: ["meters", "centimeters", "millimeters"],
    supported_area_units: ["sqm"],
    default_length_unit: "meters",
    default_area_unit: "sqm",
    default_language: "th",
    local_terminology: {
      paint_bucket: "5 gallon / 2.5 gallon tang",
      cement_bag: "50kg bag (TIS 15 SCG / Elephant brand)",
      white_cement_bag: "40kg bag",
      screeding_mix: "Poon-prap-radap (Leveling mortar)",
      tile_carton: "klong",
      pop_bag: "Gypsum board sheet (Gyproc 9mm / 12mm)",
    },
    status: "active",
    inherits_from: null,
    profile_version: "1.0.0",
    sort_order: 430,
    is_visible: true,
    admin_notes:
      "Provisional profile for Thai construction market (BCA B.E. 2522 / DPT 1301/1302)",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

/** The full 43-market array: 32 built-in pricing profiles + 11 provisional engineering profiles */
export const ALL_43_MARKET_PROFILES: MarketProfile[] = [
  ...BUILTIN_MARKET_PROFILES,
  ...PROVISIONAL_MARKET_PROFILES,
];

function profileToResolvedContext(p: MarketProfile): ResolvedMarketContext {
  return {
    marketCode: p.country_code,
    countryName: p.country_name,
    currencyCode: p.currency_code,
    currencySymbol: p.currency_symbol,
    measurementSystem: p.default_measurement_system,
    defaultLengthUnit: p.default_length_unit as PreferredLengthUnit,
    defaultAreaUnit: p.default_area_unit as PreferredAreaUnit,
    supportedLengthUnits: p.supported_length_units as PreferredLengthUnit[],
    supportedAreaUnits: p.supported_area_units as PreferredAreaUnit[],
    defaultLanguage: p.default_language,
    localTerminology: p.local_terminology || {},
    status: p.status,
    profileVersion: p.profile_version,
  };
}

// ============================================================
// CONTEXT TYPE
// ============================================================

interface MarketContextValue {
  market: ResolvedMarketContext;
  marketCode: string;
  isLoading: boolean;
  isNigeria: boolean;

  // Unit preferences
  preferredLengthUnit: PreferredLengthUnit;
  preferredAreaUnit: PreferredAreaUnit;

  // Available markets (for selector)
  availableMarkets: MarketProfile[];

  // Actions
  setMarket: (marketCode: string) => Promise<void>;
  setLengthUnit: (unit: PreferredLengthUnit) => Promise<void>;
  setAreaUnit: (unit: PreferredAreaUnit) => Promise<void>;
  refresh: () => Promise<void>;
}

const MarketContext = createContext<MarketContextValue | undefined>(undefined);

// ============================================================
// PROVIDER
// ============================================================

export function MarketProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [market, setMarketState] = useState<ResolvedMarketContext>(() => {
    try {
      const saved = localStorage.getItem(MARKET_STORAGE_KEY);
      if (saved) {
        const found = ALL_43_MARKET_PROFILES.find(
          (p) => p.country_code === saved,
        );
        if (found) return profileToResolvedContext(found);
      }
    } catch {
      // storage unavailable
    }
    return NIGERIA_DEFAULTS;
  });
  const [isLoading, setIsLoading] = useState(true);
  const [preferredLengthUnit, setPreferredLengthUnitState] =
    useState<PreferredLengthUnit>(() => {
      try {
        const saved = localStorage.getItem(LENGTH_UNIT_STORAGE_KEY);
        if (saved === "meters" || saved === "feet" || saved === "inches")
          return saved;
      } catch {
        // ignore
      }
      return market.defaultLengthUnit;
    });
  const [preferredAreaUnit, setPreferredAreaUnitState] =
    useState<PreferredAreaUnit>(() => {
      try {
        const saved = localStorage.getItem(AREA_UNIT_STORAGE_KEY);
        if (saved === "sqm" || saved === "sqft") return saved;
      } catch {
        // ignore
      }
      return market.defaultAreaUnit;
    });
  const [availableMarkets, setAvailableMarkets] = useState<MarketProfile[]>(
    ALL_43_MARKET_PROFILES,
  );
  const [userMarketCode, setUserMarketCode] = useState<string>(
    () => market.marketCode,
  );

  // Load available markets from Supabase and merge with built-in profiles
  useEffect(() => {
    let cancelled = false;
    getSupabase()
      .then((supabase) =>
        supabase
          .from("market_profiles")
          .select("*")
          .in("status", ["active", "coming_soon"])
          .eq("is_visible", true)
          .order("sort_order", { ascending: true }),
      )
      .then(({ data }) => {
        if (cancelled || !data || data.length === 0) return;
        const map = new Map<string, MarketProfile>();
        for (const p of ALL_43_MARKET_PROFILES) {
          map.set(p.country_code, p);
        }
        for (const p of data as unknown as MarketProfile[]) {
          map.set(p.country_code, p);
        }
        const merged = Array.from(map.values()).sort(
          (a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99),
        );
        setAvailableMarkets(merged);
      })
      .catch(() => {
        // Fall back to built-in profiles
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load user preferences + market profile
  const loadMarketContext = useCallback(async () => {
    setIsLoading(true);
    try {
      let marketCode = DEFAULT_MARKET_CODE;
      let prefLength: PreferredLengthUnit = "meters";
      let prefArea: PreferredAreaUnit = "sqm";

      // 1. Check local storage first (works for guests and offline).
      //    First visit (nothing saved): detect the visitor's market from
      //    local, privacy-safe signals (timezone + browser locale) so a
      //    US visitor lands on the US market - USD prices, feet/sqft -
      //    instead of the Nigerian default. Detection is the seed of a
      //    choice, never an override: once saved, the saved code wins.
      let hasSavedMarket = false;
      let hasSavedLength = false;
      let hasSavedArea = false;
      let seedFromDetection = false;
      try {
        const savedCode = localStorage.getItem(MARKET_STORAGE_KEY);
        if (savedCode) {
          marketCode = savedCode;
          hasSavedMarket = true;
        } else {
          const detected = detectMarketCode();
          if (detected) {
            marketCode = detected;
            seedFromDetection = true;
            localStorage.setItem(MARKET_STORAGE_KEY, detected);
          }
        }
        const savedLength = localStorage.getItem(LENGTH_UNIT_STORAGE_KEY);
        if (savedLength) {
          prefLength = savedLength as PreferredLengthUnit;
          hasSavedLength = true;
        }
        const savedArea = localStorage.getItem(AREA_UNIT_STORAGE_KEY);
        if (savedArea) {
          prefArea = savedArea as PreferredAreaUnit;
          hasSavedArea = true;
        }
      } catch {
        // storage unavailable - detect without persisting
        if (!hasSavedMarket) {
          const detected = detectMarketCode();
          if (detected) {
            marketCode = detected;
            seedFromDetection = true;
          }
        }
      }

      // 2. Check user preferences if logged in
      if (user) {
        try {
          const sb = await getSupabase();
          const { data: pref } = await sb
            .from("user_market_preferences")
            .select("*")
            .eq("user_id", user.id)
            .maybeSingle();

          if (pref) {
            marketCode = pref.market_code || marketCode;
            if (pref.preferred_length_unit) {
              prefLength = pref.preferred_length_unit as PreferredLengthUnit;
              hasSavedLength = true;
            }
            if (pref.preferred_area_unit) {
              prefArea = pref.preferred_area_unit as PreferredAreaUnit;
              hasSavedArea = true;
            }
          }
        } catch {
          // ignore network/db error
        }
      }

      // 3. Resolve profile from Supabase or built-in
      let resolved: ResolvedMarketContext | null = null;
      try {
        const sb2 = await getSupabase();
        const { data: profile } = await sb2
          .from("market_profiles")
          .select("*")
          .eq("country_code", marketCode)
          .maybeSingle();

        if (profile) {
          resolved = profileToResolvedContext(
            profile as unknown as MarketProfile,
          );
        }
      } catch {
        // Supabase error: use built-in
      }

      if (!resolved) {
        const foundProfile = ALL_43_MARKET_PROFILES.find(
          (p) => p.country_code === marketCode,
        );
        if (foundProfile) {
          resolved = profileToResolvedContext(foundProfile);
        } else {
          resolved = NIGERIA_DEFAULTS;
        }
      }

      // First-visit detection is a seed of a choice, not an override:
      // a brand-new non-NG visitor lands on their market's units and
      // display currency, exactly as an explicit setMarket would. Saved
      // unit preferences (this browser or the DB profile) always win.
      if (seedFromDetection && resolved) {
        if (!hasSavedLength) {
          prefLength = resolved.defaultLengthUnit;
        }
        if (!hasSavedArea) {
          prefArea = resolved.defaultAreaUnit;
        }
        try {
          if (!hasSavedLength) {
            localStorage.setItem(LENGTH_UNIT_STORAGE_KEY, prefLength);
          }
          if (!hasSavedArea) {
            localStorage.setItem(AREA_UNIT_STORAGE_KEY, prefArea);
          }
          localStorage.setItem("frelux_currency", resolved.currencyCode);
        } catch {
          // storage unavailable - the in-memory seed still applies
        }
      }

      setMarketState(resolved);
      setUserMarketCode(marketCode);
      setPreferredLengthUnitState(prefLength);
      setPreferredAreaUnitState(prefArea);
    } catch {
      setMarketState(NIGERIA_DEFAULTS);
      setUserMarketCode(DEFAULT_MARKET_CODE);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadMarketContext();
  }, [loadMarketContext]);

  // Set market (persists for guests in localStorage and for users in database)
  const setMarket = useCallback(
    async (targetCode: string) => {
      try {
        localStorage.setItem(MARKET_STORAGE_KEY, targetCode);
      } catch {
        // ignore storage errors
      }
      setUserMarketCode(targetCode);

      const targetProfile =
        availableMarkets.find((m) => m.country_code === targetCode) ||
        ALL_43_MARKET_PROFILES.find((m) => m.country_code === targetCode);

      if (targetProfile) {
        const resolved = profileToResolvedContext(targetProfile);
        setMarketState(resolved);
        setPreferredLengthUnitState(resolved.defaultLengthUnit);
        setPreferredAreaUnitState(resolved.defaultAreaUnit);

        try {
          localStorage.setItem(
            LENGTH_UNIT_STORAGE_KEY,
            resolved.defaultLengthUnit,
          );
          localStorage.setItem(AREA_UNIT_STORAGE_KEY, resolved.defaultAreaUnit);
          localStorage.setItem("frelux_currency", resolved.currencyCode);
          window.dispatchEvent(new Event("storage"));
          window.dispatchEvent(
            new CustomEvent("frelux:market-changed", {
              detail: { market: targetProfile },
            }),
          );
        } catch {
          // ignore storage errors
        }
      }

      if (user) {
        try {
          const sb3 = await getSupabase();
          await sb3
            .from("user_market_preferences")
            .upsert(
              { user_id: user.id, market_code: targetCode },
              { onConflict: "user_id" },
            );
        } catch {
          /* ignore, non-critical */
        }
      }
    },
    [user, availableMarkets],
  );

  const setLengthUnit = useCallback(
    async (unit: PreferredLengthUnit) => {
      setPreferredLengthUnitState(unit);
      try {
        localStorage.setItem(LENGTH_UNIT_STORAGE_KEY, unit);
      } catch {
        // ignore
      }
      if (!user) return;
      try {
        const sb4 = await getSupabase();
        await sb4
          .from("user_market_preferences")
          .upsert(
            { user_id: user.id, preferred_length_unit: unit },
            { onConflict: "user_id" },
          );
      } catch {
        /* ignore */
      }
    },
    [user],
  );

  const setAreaUnit = useCallback(
    async (unit: PreferredAreaUnit) => {
      setPreferredAreaUnitState(unit);
      try {
        localStorage.setItem(AREA_UNIT_STORAGE_KEY, unit);
      } catch {
        // ignore
      }
      if (!user) return;
      try {
        const sb5 = await getSupabase();
        await sb5
          .from("user_market_preferences")
          .upsert(
            { user_id: user.id, preferred_area_unit: unit },
            { onConflict: "user_id" },
          );
      } catch {
        /* ignore */
      }
    },
    [user],
  );

  const value: MarketContextValue = {
    market,
    marketCode: userMarketCode,
    isLoading,
    isNigeria: userMarketCode === "NG",
    preferredLengthUnit,
    preferredAreaUnit,
    availableMarkets,
    setMarket,
    setLengthUnit,
    setAreaUnit,
    refresh: loadMarketContext,
  };

  return (
    <MarketContext.Provider value={value}>{children}</MarketContext.Provider>
  );
}

// ============================================================
// HOOK
// ============================================================

/**
 * Currency code for structured-data Offer tags: the visitor's market
 * currency, falling back to the NG reference currency. Free products
 * (price 0) still need a valid ISO currency; this keeps the tag
 * market-accurate instead of asserting NGN worldwide.
 */
export function useSeoOfferCurrency(): string {
  const { market } = useMarket();
  return market.currencyCode || "NGN";
}

export function useMarket(): MarketContextValue {
  const ctx = useContext(MarketContext);
  if (!ctx) {
    // If no provider, return Nigeria defaults (safe fallback)
    return {
      market: NIGERIA_DEFAULTS,
      marketCode: DEFAULT_MARKET_CODE,
      isLoading: false,
      isNigeria: true,
      preferredLengthUnit: "meters",
      preferredAreaUnit: "sqm",
      availableMarkets: ALL_43_MARKET_PROFILES,
      setMarket: async () => {},
      setLengthUnit: async () => {},
      setAreaUnit: async () => {},
      refresh: async () => {},
    };
  }
  return ctx;
}

/**
 * Market-aware presentation of the curated local terminology carried by
 * the visitor's market profile (pack sizes, container and material
 * names such as "1 gal / 5 gal pail" or "Plasterboard").
 *
 * NG keeps the site's established phrasing: the fallback text IS the
 * Nigerian local phrasing the product was written in, so rendering is
 * byte-for-byte unchanged for the reference market. Every other market
 * renders its curated profile term; a profile without the entry falls
 * back to the same text - never a guessed synonym. Presentation only:
 * calculator IDs, analytics and engine logic are untouched.
 */
export function useLocalTerm() {
  const { market, marketCode } = useMarket();
  return useCallback(
    (key: string, fallback: string): string => {
      if (marketCode === "NG") return fallback;
      return market.localTerminology?.[key]?.trim() || fallback;
    },
    [market, marketCode],
  );
}

// ============================================================
// HELPER: Get current currency symbol
// ============================================================

export function useCurrencySymbol(): string {
  const { market } = useMarket();
  return market.currencySymbol;
}

export function useCurrencyCode(): string {
  const { market } = useMarket();
  return market.currencyCode;
}

/**
 * Currency a new quote is priced in: the visitor's market currency, then their
 * chosen display currency, and an empty string when neither is known.
 *
 * Never falls back to naira. A market FRELUX has no profile for gets an honest
 * gap so the UI can say "currency not set" instead of quietly quoting in
 * another country's money.
 */
export function useQuoteCurrencyCode(): string {
  const { market } = useMarket();
  return market.currencyCode || getActiveDisplayCurrency() || "";
}
