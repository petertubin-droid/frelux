/**
 * Which /pro/{category}/{location} pages have real supply.
 *
 * Rows are indexable pro_profiles with their embedded
 * pro_profile_locations(location_id). A category|location pair is covered
 * only when one profile is in that trade AND works in that place, never as a
 * cartesian product of taxonomies.
 */
export function proCoverageFromProfiles(
  rows: ReadonlyArray<Record<string, unknown>>,
): Set<string> {
  const out = new Set<string>();
  for (const r of rows) {
    const cat = String(r.category_id ?? "");
    const locs = Array.isArray(r.pro_profile_locations) ? r.pro_profile_locations : [];
    if (!cat) continue;
    for (const l of locs as Array<Record<string, unknown>>) {
      const loc = String(l?.location_id ?? "");
      if (loc) out.add(`${cat}|${loc}`);
    }
  }
  return out;
}
