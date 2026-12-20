/**
 * Unit helpers for the specialist pages: the BOQ Studio unit vocabulary and
 * exact SI to US customary conversions for summaries in feet markets.
 */

/** Map an engine unit onto a unit BOQ Studio's spreadsheet importer knows. */
export function boqUnit(unit: string): string {
  const u = unit.trim();
  const map: Record<string, string> = {
    "m²": "m2",
    "m³": "m3",
    L: "litres",
    l: "litres",
    sets: "nr",
    set: "nr",
    pairs: "nr",
    pair: "nr",
    nr: "nr",
    m: "m",
    kg: "kg",
    t: "t",
    lengths: "lengths",
    sheets: "sheets",
    rolls: "rolls",
    bags: "bags",
  };
  return map[u] ?? "item";
}

const IMPERIAL: Record<string, { factor: number; unit: string }> = {
  m: { factor: 1 / 0.3048, unit: "ft" },
  mm: { factor: 1 / 25.4, unit: "in" },
  "m²": { factor: 1 / 0.09290304, unit: "sq ft" },
  "m³": { factor: 1 / 0.764554857984, unit: "cu yd" },
  kg: { factor: 1 / 0.45359237, unit: "lb" },
  L: { factor: 1 / 3.785411784, unit: "US gal" },
  "L/s": { factor: 60 / 3.785411784, unit: "US gpm" },
  "m³/h": { factor: 1000 / 60 / 3.785411784, unit: "US gpm" },
  // 1 psf = 47.880 Pa = 0.04788 kPa, so 1 kPa = 20.885 psf (same as kN/m²).
  kPa: { factor: 1 / 0.04788025898, unit: "psf" },
  kN: { factor: 1 / 4.4482216152605, unit: "kip" },
  "kN/m²": { factor: 1 / 0.04788025898, unit: "psf" },
  "m/s": { factor: 1 / 0.00508, unit: "fpm" },
};

export function imperialOf(
  value: number,
  unit: string,
): { value: number; unit: string } | null {
  const c = IMPERIAL[unit.trim()];
  if (!c || !Number.isFinite(value)) return null;
  const v = value * c.factor;
  return { value: Math.round(v * 100) / 100, unit: c.unit };
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const dp = abs >= 1000 ? 0 : abs >= 100 ? 1 : 2;
  return value.toLocaleString("en-US", { maximumFractionDigits: dp });
}
