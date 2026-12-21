/**
 * FRELUX EC3 / OpenEPD Integration (Sustainability Pillar 5)
 *
 * Direct integration with the Building Transparency EC3 API for
 * plant-specific, third-party verified Environmental Product
 * Declarations, replacing static admin-configured carbon estimates
 * with live EPD data wherever a declaration covers the material.
 *
 * Architecture:
 *   Browser/client → supabase edge function `ec3-epd-lookup`
 *   (holds the EC3 API key server-side, never in the bundle)
 *   → https://api.buildingtransparency.org/api/ec3
 *
 * House rules, identical to the whole carbon engine:
 *   - EPD data WINS per category when the edge function returns a
 *     verified declaration; admin-configured factors remain the
 *     fallback, clearly labeled as estimates.
 *   - A missing key, a network failure or a malformed response is a
 *     typed REFUSAL with the reason — a number is never invented,
 *     and the assessment silently falls back to admin factors with
 *     a warning saying exactly that.
 *   - Every EPD factor carries its declaration id, plant name and
 *     verification metadata so an assessor can audit the chain.
 */

import type { RicsModule } from "./whole-life-carbon";

// ─────────────────────────────────────────────
// Contracts
// ─────────────────────────────────────────────

export interface Ec3EpdSearchRequest {
  /** Material search term, e.g. "ready-mix concrete" or an EC3 category name. */
  materialQuery: string;
  /** Optional plant name / geography filter for plant-specific EPDs. */
  plant?: string;
  /** ISO country code for geography matching, e.g. "US", "GB". */
  country?: string;
  /** Max declarations to return (default 5, hard cap 20). */
  limit?: number;
}

export interface EpdFactor {
  /** Frelux category this factor applies to (normalized lowercase). */
  category: string;
  /** Display label of the declared product. */
  label: string;
  /** EC3/OpenEPD declaration id. */
  epd_id: string;
  /** Declared unit, canonicalised ("m3", "kg", "t", "m2", "m", "nr"). */
  unit: string;
  /** GWP in kgCO2e per one `unit`, product stage (A1–A3). */
  kg_co2e_per_unit: number;
  /** Manufacturing plant, when the EPD is plant-specific. */
  plant: string | null;
  /** Publisher of the declaration (e.g. an ISO 14025 program operator). */
  publisher: string | null;
  /** Declaration validity window from the EPD itself. */
  valid_until: string | null;
  /** Third-party verification status straight from the EPD. */
  verified: boolean;
  /** Lifecycle modules the declaration covers, as EC3/OpenEPD reports them. */
  modules: string[];
  /** Full source citation for the audit narrative. */
  source_reference: string;
}

export interface Ec3LookupOutcome {
  ok: boolean;
  factors: EpdFactor[];
  /** Why the lookup did not produce EPD data, when it did not. */
  reason: string | null;
  /** Raw count of declarations the API returned before normalization. */
  rawCount: number;
  /** Declarations that carried no usable GWP value or declared unit and were dropped. */
  dropped: number;
}

// ─────────────────────────────────────────────
// Normalization — EC3 and OpenEPD shapes
// ─────────────────────────────────────────────

/** Coerce an EPD-unit field to a single string, keeping any declared quantity ("1000 kg"). */
function epdUnit(raw: unknown): string {
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  if (Array.isArray(raw) && typeof raw[0] === "string") return raw[0].trim();
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    const qty =
      typeof o.qty === "number" || typeof o.qty === "string"
        ? String(o.qty).trim()
        : typeof o.amount === "number" || typeof o.amount === "string"
          ? String(o.amount).trim()
          : "";
    for (const k of ["unit", "name", "value", "id"]) {
      if (typeof o[k] === "string" && (o[k] as string).trim()) {
        const u = (o[k] as string).trim();
        return qty && !/^\d/.test(u) ? `${qty} ${u}` : u;
      }
    }
  }
  return "";
}

/** Canonical declared units FRELUX can set against an estimate line. */
export type CanonicalEpdUnit = "kg" | "t" | "m3" | "m2" | "m" | "nr";

const UNIT_ALIASES: Record<string, CanonicalEpdUnit> = {
  kg: "kg", kgs: "kg", kilogram: "kg", kilograms: "kg", kilogramme: "kg",
  t: "t", tonne: "t", tonnes: "t", ton: "t", tons: "t", "metric ton": "t", "metric tons": "t", mt: "t",
  m3: "m3", "m^3": "m3", "m³": "m3", "cubic meter": "m3", "cubic meters": "m3", "cubic metre": "m3", "cubic metres": "m3", cum: "m3",
  m2: "m2", "m^2": "m2", "m²": "m2", "sq m": "m2", sqm: "m2", "square meter": "m2", "square meters": "m2", "square metre": "m2", "square metres": "m2",
  m: "m", meter: "m", meters: "m", metre: "m", metres: "m", lm: "m", "linear meter": "m", "linear metre": "m",
  nr: "nr", no: "nr", each: "nr", ea: "nr", item: "nr", items: "nr", unit: "nr", units: "nr", piece: "nr", pieces: "nr", pcs: "nr",
};

/**
 * Read a declared unit such as "m3", "1 m³", "1000 kg" or "tonne" into a
 * canonical unit and the quantity the GWP is declared for. Returns null when
 * the unit is missing or not one FRELUX can match to a line: such a
 * declaration is dropped, never assumed to be per kg.
 */
export function parseDeclaredUnit(
  raw: string | null | undefined,
): { unit: CanonicalEpdUnit; quantity: number } | null {
  if (!raw) return null;
  const text = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!text) return null;
  const m = /^(\d+(?:\.\d+)?)\s*(.*)$/.exec(text);
  let quantity = 1;
  let unitText = text;
  if (m) {
    quantity = Number(m[1]);
    unitText = m[2].trim();
    if (!Number.isFinite(quantity) || quantity <= 0) return null;
  }
  const unit = UNIT_ALIASES[unitText];
  if (!unit) return null;
  return { unit, quantity };
}

/** Factor that converts "per `from`" into "per `to`", or null when they are not the same kind of quantity. */
export function perUnitConversion(
  from: CanonicalEpdUnit,
  to: CanonicalEpdUnit,
): number | null {
  if (from === to) return 1;
  // GWP per tonne → per kg is ÷ 1000, per kg → per tonne is × 1000.
  if (from === "t" && to === "kg") return 1 / 1000;
  if (from === "kg" && to === "t") return 1000;
  return null;
}

/** Coerce a GWP field (kgCO2e per declared unit) to a finite number. */
function epdGwp(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && raw.trim() !== "") {
    const v = Number(raw);
    if (Number.isFinite(v)) return v;
  }
  if (Array.isArray(raw)) {
    for (const el of raw) {
      const v = epdGwp(el);
      if (v !== null) return v;
    }
  }
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    for (const k of ["value", "amount", "kgCO2e", "gwp", "a1a3"]) {
      const v = epdGwp(o[k]);
      if (v !== null) return v;
    }
  }
  return null;
}

function str(raw: unknown): string | null {
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

/**
 * Normalize one raw EC3 EPD object (or an OpenEPD-flavoured record) into an
 * EpdFactor. Returns null when the declaration carries no usable GWP — such
 * entries are counted and dropped, never estimated.
 */
export function normalizeEpd(
  raw: Record<string, unknown>,
  fallbackCategory: string,
): EpdFactor | null {
  const id =
    str(raw.id) ?? str(raw.epd_id) ?? str(raw.epdId) ?? str(raw.openEPD) ?? null;
  if (!id) return null;

  const declared = raw.declared_unit ?? raw.declaredUnit ?? raw.unit;
  const declaredText = epdUnit(declared);
  const parsedUnit = parseDeclaredUnit(declaredText);
  // A declaration whose unit is missing or unreadable cannot be set against
  // any quantity: drop it instead of assuming it is per kg.
  if (!parsedUnit) return null;
  const gwpRaw =
    raw.embodied_carbon ?? raw.embodiedCarbon ?? raw.gwp ?? raw.co2e ?? null;
  const gwp = epdGwp(gwpRaw);
  if (gwp === null || gwp < 0) return null;

  const name =
    str(raw.name) ?? str(raw.product_name) ?? str(raw.material_name) ?? id;
  const plant = str(raw.plant) ?? str(raw.plant_name) ?? str(raw.manufacturer);
  const publisher =
    str(raw.publisher) ?? str(raw.program_operator) ?? str(raw.issuer);
  const validUntil =
    str(raw.date_valid_until) ?? str(raw.valid_until) ?? str(raw.expires);
  const verifiedRaw = raw.verified ?? raw.third_party_verified ?? raw.conformity;
  const verified =
    verifiedRaw === true ||
    (typeof verifiedRaw === "string" &&
      /verified|third.party|iso ?14025/i.test(verifiedRaw));

  const modules: string[] = Array.isArray(raw.lc_modules ?? raw.modules)
    ? ((raw.lc_modules ?? raw.modules) as unknown[])
        .map((m) => str(m))
        .filter((m): m is string => m !== null)
    : typeof (raw.lc_modules ?? raw.modules) === "string"
      ? [String(raw.lc_modules ?? raw.modules)]
      : [];

  const category =
    str(raw.category) ?? str(raw.ec3_category) ?? fallbackCategory;
  const ref = `EC3 EPD ${id} — ${name}${plant ? ` (plant: ${plant})` : ""}${
    publisher ? `, published by ${publisher}` : ""
  }`;

  return {
    category: category.toLowerCase(),
    label: name,
    epd_id: id,
    unit: parsedUnit.unit,
    // GWP restated per one canonical unit (a "1000 kg" declaration ÷ 1000).
    kg_co2e_per_unit: gwp / parsedUnit.quantity,
    plant,
    publisher,
    valid_until: validUntil,
    verified,
    modules: modules.length > 0 ? modules : ["A1", "A2", "A3"],
    source_reference: ref,
  };
}

// ─────────────────────────────────────────────
// Edge function transport
// ─────────────────────────────────────────────

/** Injectable transport so tests run without Supabase; production uses supabase.functions.invoke. */
export type Ec3Transport = (req: Ec3EpdSearchRequest) => Promise<unknown>;

/** Normalize an edge-function response envelope into an outcome. */
export function ec3ResponseToOutcome(
  response: unknown,
  materialQuery: string,
): Ec3LookupOutcome {
  const out: Ec3LookupOutcome = {
    ok: false,
    factors: [],
    reason: null,
    rawCount: 0,
    dropped: 0,
  };
  if (!response || typeof response !== "object") {
    out.reason =
      "The EC3 lookup returned no usable payload: EPD data was not fetched and nothing was invented.";
    return out;
  }
  const res = response as Record<string, unknown>;
  if (res.error) {
    out.reason =
      typeof res.error === "string"
        ? `${res.error} EPD data was not fetched and nothing was invented.`
        : "The EC3 lookup failed: EPD data was not fetched and nothing was invented.";
    return out;
  }
  const list = Array.isArray(res.epds)
    ? res.epds
    : Array.isArray(res.data)
      ? res.data
      : Array.isArray(response)
        ? (response as unknown[])
        : null;
  if (!list) {
    out.reason =
      "The EC3 lookup response had no declaration list: EPD data was not fetched and nothing was invented.";
    return out;
  }
  out.rawCount = list.length;
  for (const raw of list) {
    if (!raw || typeof raw !== "object") {
      out.dropped += 1;
      continue;
    }
    const f = normalizeEpd(raw as Record<string, unknown>, materialQuery);
    if (f) {
      out.factors.push(f);
    } else {
      out.dropped += 1;
    }
  }
  if (out.factors.length === 0) {
    out.reason = `The EC3 lookup returned ${out.rawCount} declaration(s) for '${materialQuery}' but none carried a usable GWP value and declared unit: no EPD factor was adopted.`;
    return out;
  }
  out.ok = true;
  return out;
}

/** Run one EPD lookup through the injected transport. */
export async function lookupEc3Epds(
  req: Ec3EpdSearchRequest,
  transport: Ec3Transport,
): Promise<Ec3LookupOutcome> {
  try {
    const response = await transport(req);
    return ec3ResponseToOutcome(response, req.materialQuery);
  } catch (e) {
    return {
      ok: false,
      factors: [],
      reason: `The EC3 lookup could not reach the API (${e instanceof Error ? e.message : "network error"}): EPD data was not fetched and nothing was invented.`,
      rawCount: 0,
      dropped: 0,
    };
  }
}

// ─────────────────────────────────────────────
// EPD × admin factor merge
// ─────────────────────────────────────────────

export interface AdminCarbonFactorLike {
  category: string;
  unit: string;
  kg_co2e_per_unit: number;
  source_reference: string;
  module_stage?: string | null;
}

export interface MergedCarbonFactor extends AdminCarbonFactorLike {
  /** "epd" wins over "admin" per category; the label keeps the chain auditable. */
  source: "epd" | "admin";
  epd_id?: string;
  plant?: string | null;
  verified?: boolean;
}

export interface EpdMergeOptions {
  /**
   * Date the assessment is made (ISO date or Date). A declaration whose
   * valid_until is before it is expired and not used. Defaults to today.
   */
  asOf?: Date | string;
}

function isoDay(d: Date | string | undefined): string {
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
  const date = d instanceof Date ? d : new Date();
  return date.toISOString().slice(0, 10);
}

/**
 * Merge EPD factors with FRELUX-configured table. A declaration replaces the
 * planning factor for its category only when it is third-party verified, in
 * date, and declared in a unit the line quantity can be set against (the
 * planning factor's unit, with kg ↔ tonne converted). Anything else is named
 * in a warning and the planning factor stays. Every entry carries its source.
 */
export function mergeEpdWithAdminFactors(
  epdFactors: readonly EpdFactor[],
  adminFactors: readonly AdminCarbonFactorLike[],
  options: EpdMergeOptions = {},
): { factors: MergedCarbonFactor[]; replaced: string[]; warnings: string[] } {
  const warnings: string[] = [];
  const factors: MergedCarbonFactor[] = [];
  const replaced: string[] = [];
  const today = isoDay(options.asOf);

  const adminByCategory = new Map<string, AdminCarbonFactorLike>();
  for (const a of adminFactors) {
    const cat = a.category.trim().toLowerCase();
    if (!adminByCategory.has(cat)) adminByCategory.set(cat, a);
  }

  const notVerified: string[] = [];
  const expired: string[] = [];
  const wrongUnit: string[] = [];
  const epdByCategory = new Map<string, MergedCarbonFactor>();

  for (const f of epdFactors) {
    const cat = f.category.trim().toLowerCase();
    // First usable declaration per category wins; later ones are ignored.
    if (epdByCategory.has(cat)) continue;
    if (!f.verified) {
      notVerified.push(`${f.epd_id} (${cat})`);
      continue;
    }
    if (f.valid_until && isoDay(f.valid_until) < today) {
      expired.push(`${f.epd_id} (${cat}, expired ${isoDay(f.valid_until)})`);
      continue;
    }
    const epdUnitParsed = parseDeclaredUnit(f.unit);
    if (!epdUnitParsed) {
      wrongUnit.push(`${f.epd_id} (${cat}, unit '${f.unit}')`);
      continue;
    }
    let unit: string = epdUnitParsed.unit;
    let perUnit = f.kg_co2e_per_unit / epdUnitParsed.quantity;
    const admin = adminByCategory.get(cat);
    if (admin) {
      const adminUnit = parseDeclaredUnit(admin.unit);
      const k = adminUnit ? perUnitConversion(epdUnitParsed.unit, adminUnit.unit) : null;
      if (k === null || !adminUnit) {
        wrongUnit.push(
          `${f.epd_id} (${cat}: declared per ${epdUnitParsed.unit}, the line is measured in ${admin.unit})`,
        );
        continue;
      }
      // Restate per the line's unit (e.g. per tonne → per kg). An admin unit
      // stated for a quantity ("1000 kg") is per that many canonical units.
      perUnit = perUnit * k * adminUnit.quantity;
      unit = admin.unit;
    }
    epdByCategory.set(cat, {
      category: cat,
      unit,
      kg_co2e_per_unit: perUnit,
      source_reference: f.source_reference,
      module_stage: (f.modules.find((m) => m === "A1") ? "A1" : f.modules[0]) || "A1",
      source: "epd",
      epd_id: f.epd_id,
      plant: f.plant,
      verified: true,
    });
  }

  factors.push(...epdByCategory.values());

  for (const a of adminFactors) {
    const cat = a.category.trim().toLowerCase();
    if (epdByCategory.has(cat)) {
      if (!replaced.includes(cat)) replaced.push(cat);
      continue;
    }
    factors.push({
      category: cat,
      unit: a.unit,
      kg_co2e_per_unit: a.kg_co2e_per_unit,
      source_reference: a.source_reference,
      module_stage: a.module_stage ?? null,
      source: "admin",
    });
  }

  if (replaced.length > 0) {
    warnings.push(
      `Third-party verified EPDs replaced the planning factor for: ${replaced.join(", ")}.`,
    );
  }
  if (notVerified.length > 0) {
    warnings.push(
      `Not used, the declaration is not third-party verified: ${notVerified.join("; ")}. The planning factor stays.`,
    );
  }
  if (expired.length > 0) {
    warnings.push(
      `Not used, the declaration has expired: ${expired.join("; ")}. The planning factor stays.`,
    );
  }
  if (wrongUnit.length > 0) {
    warnings.push(
      `Not used, the declared unit does not match the line: ${wrongUnit.join("; ")}. The planning factor stays.`,
    );
  }
  if (epdFactors.length > 0 && epdByCategory.size === 0) {
    warnings.push(
      "No EPD declaration could be used for this estimate: every line uses FRELUX planning factors, which are estimates, not declarations.",
    );
  } else if (epdByCategory.size > 0 && replaced.length === 0) {
    warnings.push(
      "The usable EPD declarations did not match a category in this estimate: every line uses FRELUX planning factors, which are estimates, not declarations.",
    );
  }

  return { factors, replaced, warnings };
}

/** RICS modules an EPD factor reports (re-export convenience for consumers). */
export function epdModules(f: EpdFactor): RicsModule[] {
  return f.modules.filter((m): m is RicsModule =>
    ["A1", "A2", "A3", "A4", "A5", "B1", "B2", "B3", "B4", "B5", "B6", "B7", "C1", "C2", "C3", "C4", "D"].includes(m),
  );
}
