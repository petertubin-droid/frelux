/**
 * Public Nigerian state/city/geopolitical zone groupings and honest
 * "Last updated" date helpers for the material price database.
 *
 * Uses only canonical Nigerian launch city slugs already tracked in
 * src/lib/price-index/queries.ts. Contains zero fabricated prices or
 * synthetic regional multipliers.
 */

export const ALL_NG_REGIONS = "all";
export const NIGERIA_REGION_STORAGE_KEY = "frelux.price-index.ng-region";

export interface NigeriaRegionGroup {
  key: string;
  label: string;
  statesLabel: string;
  citySlugs: readonly string[];
}

export const NIGERIA_REGION_GROUPS: readonly NigeriaRegionGroup[] = [
  {
    key: "lagos",
    label: "Lagos",
    statesLabel: "Lagos State",
    citySlugs: ["lagos"],
  },
  {
    key: "abuja",
    label: "Abuja (FCT)",
    statesLabel: "Federal Capital Territory",
    citySlugs: ["abuja"],
  },
  {
    key: "south-east",
    label: "South-East",
    statesLabel: "Enugu, Anambra, Imo",
    citySlugs: ["enugu", "onitsha", "owerri"],
  },
  {
    key: "south-south",
    label: "South-South",
    statesLabel: "Rivers, Edo, Delta, Akwa Ibom, Cross River",
    citySlugs: ["port-harcourt", "benin-city", "warri", "uyo", "calabar"],
  },
  {
    key: "south-west",
    label: "South-West",
    statesLabel: "Lagos, Oyo, Ogun",
    citySlugs: ["lagos", "ibadan", "abeokuta"],
  },
  {
    key: "north-west",
    label: "North-West",
    statesLabel: "Kano, Kaduna",
    citySlugs: ["kano", "kaduna"],
  },
  {
    key: "north-central",
    label: "North-Central",
    statesLabel: "FCT, Plateau",
    citySlugs: ["abuja", "jos"],
  },
];

export function getNigeriaRegionByKey(key: string): NigeriaRegionGroup | null {
  if (!key || key === ALL_NG_REGIONS) return null;
  return NIGERIA_REGION_GROUPS.find((group) => group.key === key) ?? null;
}

export function cityMatchesNigeriaRegion(
  citySlug: string | null | undefined,
  regionKey: string,
): boolean {
  const region = getNigeriaRegionByKey(regionKey);
  if (!region) return true;
  if (!citySlug) return false;
  return region.citySlugs.includes(citySlug.trim().toLowerCase());
}

/**
 * Returns the newest valid ISO calendar date (YYYY-MM-DD) from a list of
 * date/timestamp strings, or null when no valid date exists.
 */
export function latestEffectiveDate(
  dates: ReadonlyArray<string | null | undefined>,
): string | null {
  let latest: string | null = null;
  for (const raw of dates) {
    if (!raw) continue;
    const trimmed = raw.trim();
    const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (!match) continue;
    const iso = match[1];
    if (Number.isNaN(Date.parse(`${iso}T00:00:00Z`))) continue;
    if (!latest || iso > latest) latest = iso;
  }
  return latest;
}

const PUBLIC_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * Formats YYYY-MM-DD safely in UTC (no local timezone off-by-one shift).
 */
export function formatPublicDate(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (
    !Number.isInteger(year) ||
    monthIdx < 0 ||
    monthIdx > 11 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  return `${day} ${PUBLIC_MONTHS[monthIdx]} ${year}`;
}

export function writeNigeriaRegionPreference(regionKey: string): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(NIGERIA_REGION_STORAGE_KEY, regionKey);
    }
  } catch {
    // Ignore storage denial in restricted browser contexts.
  }
}
