/**
 * Room programmes researched per building type.
 *
 * The catalogue's rooms come from a zoned packer: each room's area is derived
 * from a pattern rather than from what that kind of house is actually built
 * with. That draws a correct plan, but a three bedroom bungalow and a three
 * bedroom flat end up with the same proportions. This module carries a
 * researched programme for a type, with the source it came from, and the plan
 * builder prefers it. A type without an entry keeps the packer, so coverage only
 * ever grows.
 *
 * A programme is a set of rooms as built in Nigeria: the master bedroom and its
 * ensuite, the shared bedrooms, the living and dining spaces, the kitchen, the
 * store and the wet rooms. Dimensions are the published reference figures in
 * metres; the tier scale is applied on top, so economy, standard and luxury
 * still differ.
 */

import type { ProgrammeRoom } from "@/lib/measurement/building-type-catalogue";

export interface ResearchedProgramme {
  /** What the figures describe, in one line. */
  basis: string;
  /** Where the figures come from, so a plan can be traced to a source. */
  sources: string[];
  rooms: ProgrammeRoom[];
}

const room = (
  family: ProgrammeRoom["family"],
  spaceType: ProgrammeRoom["spaceType"],
  label: string,
  l: number,
  w: number,
  extra: Partial<ProgrammeRoom> = {},
): ProgrammeRoom => ({ family, spaceType, label, l, w, ...extra });

/**
 * Batch one: the Nigerian residential types with published room schedules.
 * Every figure below is inside the range its source publishes, and the note on
 * each entry says which source settled the proportions.
 */
export const RESEARCHED_PROGRAMMES: Record<string, ResearchedProgramme> = {
  // The plans for this type are drawn from the owner-supplied plan (see
  // reference-plans.ts); this programme records the published sizes that
  // plan is checked against.
  "3br-bungalow": {
    basis:
      "A 90-140 m² three bedroom bungalow: 22 m² master bedroom, two shared bedrooms of 3.2-3.6 m, one shared bath, a store, and a living room of about 30 m².",
    sources: [
      "nigeriabuildingcost.ng, 3 Bedroom Bungalow Floor Plan in Nigeria: room sizes (90-140 m² internal, ~22 m² bedroom, 1-2 shared bathrooms, store)",
      "Published Nigerian 3-bedroom plan measurements: Bedroom 1 4.0 x 4.0 m, common bath 1.8 x 2.4 m, Bedroom 3 3.2 x 3.6 m",
      "plan7architect room size guide: living 30-40 m², master bedroom 12-20 m², kitchen 10-15 m²",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.4, 1.8, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 6.0, 5.0, { windows: 3 }),
      room("living", "dining", "Dining", 4.2, 3.6, { windows: 2 }),
      room("kitchen", "kitchen", "Kitchen", 3.6, 3.0, { windows: 2 }),
      room("bedroom", "bedroom", "Master Bedroom", 4.0, 4.0, { windows: 2 }),
      room("wet", "bathroom", "Master Bath", 2.4, 1.8),
      room("bedroom", "bedroom", "Bedroom 2", 3.6, 3.4, { windows: 2 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.6, 3.2, { windows: 2 }),
      room("wet", "bathroom", "Common Bath", 2.4, 1.8),
      room("wet", "toilet", "Guest Toilet", 1.8, 1.2),
      room("service", "store", "Store", 2.4, 1.8),
      room("service", "corridor", "Corridor", 7.0, 1.5, { doors: 0 }),
    ],
  },
  "3br-duplex": {
    basis:
      "A two storey duplex in the published Nigerian arrangement, at three bedrooms: living, dining and kitchen on the ground floor with a guest toilet and store, the bedrooms ensuite above. The catalogue publishes no four bedroom duplex, so the published four bedroom schedule settles the arrangement rather than the count.",
    sources: [
      "nextgenstructuresltd.com, 4-Bedroom Duplex Design in Nigeria: 235 m² over two floors, all bedrooms ensuite",
      "nigerianhouseplans.com Ref 4224, 4 bedroom duplex: ground floor living, dining, kitchen, store",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.6, 2.0, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 6.6, 5.4, { windows: 3 }),
      room("living", "dining", "Dining", 4.6, 3.8, { windows: 2 }),
      room("kitchen", "kitchen", "Kitchen", 4.2, 3.4, { windows: 2 }),
      room("wet", "toilet", "Guest Toilet", 1.8, 1.2),
      room("service", "store", "Store", 2.4, 1.8),
      room("bedroom", "bedroom", "Master Bedroom", 4.6, 4.2, { windows: 2 }),
      room("wet", "bathroom", "Master Bath", 2.6, 2.0),
      room("bedroom", "bedroom", "Bedroom 2", 3.9, 3.6, { windows: 2 }),
      room("wet", "bathroom", "Ensuite 2", 2.2, 1.8),
      room("bedroom", "bedroom", "Bedroom 3", 3.9, 3.6, { windows: 2 }),
      room("wet", "bathroom", "Ensuite 3", 2.2, 1.8),
      room("service", "corridor", "Landing", 5.0, 2.0, { doors: 0 }),
    ],
  },
  "3br-apartment": {
    basis:
      "A three bedroom flat on one floor: the flat's own entrance lobby, a shared bath, and the living room opening to a balcony.",
    sources: [
      "nigerianhouseplans.com Ref 3048, 1, 2 and 3 bedroom flats",
      "plan7architect room size guide: living 30-40 m², master bedroom 12-20 m², kitchen 10-15 m²",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.2, 1.6, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 5.6, 4.8, { windows: 2 }),
      room("living", "dining", "Dining", 4.0, 3.4, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.4, 2.8, { windows: 2 }),
      room("bedroom", "bedroom", "Master Bedroom", 4.0, 3.8, { windows: 2 }),
      room("wet", "bathroom", "Master Bath", 2.2, 1.8),
      room("bedroom", "bedroom", "Bedroom 2", 3.6, 3.2, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.4, 3.2, { windows: 1 }),
      room("wet", "bathroom", "Common Bath", 2.2, 1.6),
      room("service", "corridor", "Lobby", 3.2, 1.6, { doors: 0 }),
      room("living", "balcony", "Balcony", 3.0, 1.5, { doors: 1, windows: 0 }),
    ],
  },
  // The studio keeps the packer: the tier programme adds an ensuite, a
  // general bathroom, a wardrobe and an ante room per bedroom, which is right
  // for a house and wrong for a one-room flat.
  //
  // Batch two: the types the England space standard describes by storey and
  // bedspaces, used where the site publishes no Nigerian schedule for that
  // shape. The standard fixes the gross internal area and the bedroom minima
  // (single 7.5 m2 and 2.15 m wide, double 11.5 m2, first double 2.75 m wide),
  // so the rooms below sum just under the area it sets for the type.
  "1br-apartment": {
    basis:
      "A one bedroom two person flat: the England space standard sets 50 m2 gross internal area on one storey, with a double bedroom of at least 11.5 m2 and 2.75 m wide, and 1.5 m2 of built-in storage.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 1b 2p one storey dwelling 50 m2, built-in storage 1.5 m2",
      "GOV.UK, same standard: double bedroom at least 11.5 m2 and the first double at least 2.75 m wide",
    ],
    rooms: [
      room("service", "corridor", "Entrance Hall", 2.4, 1.3, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.0, 3.2, { windows: 2 }),
      room("living", "dining", "Dining", 2.6, 2.2, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 2.8, 2.4, { windows: 1 }),
      room("bedroom", "bedroom", "Master Bedroom", 3.6, 3.2, { windows: 2 }),
      room("wet", "bathroom", "Bathroom", 2.2, 1.7),
      room("service", "store", "Store", 1.6, 1.0),
      room("living", "balcony", "Balcony", 2.4, 1.2, { doors: 1, windows: 0 }),
    ],
  },
  "2br-apartment": {
    basis:
      "A two bedroom four person flat: the England space standard sets 70 m2 gross internal area on one storey, with a double bedroom of at least 11.5 m2 and 2.0 m2 of built-in storage.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 2b 4p one storey dwelling 70 m2, built-in storage 2.0 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, first double at least 2.75 m wide, every other double at least 2.55 m wide",
    ],
    rooms: [
      room("service", "corridor", "Entrance Hall", 2.6, 1.3, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.4, 3.6, { windows: 2 }),
      room("living", "dining", "Dining", 3.0, 2.4, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.0, 2.4, { windows: 1 }),
      room("bedroom", "bedroom", "Master Bedroom", 3.8, 3.2, { windows: 2 }),
      room("wet", "bathroom", "Bathroom", 2.2, 1.7),
      room("bedroom", "bedroom", "Bedroom 2", 3.6, 3.2, { windows: 1 }),
      room("wet", "toilet", "WC", 1.8, 1.2),
      room("service", "store", "Store", 1.8, 1.1),
      room("living", "balcony", "Balcony", 2.6, 1.2, { doors: 1, windows: 0 }),
    ],
  },
  "3br-terrace": {
    basis:
      "A three bedroom five person terraced house over two storeys: the England space standard sets 93 m2 gross internal area, living and kitchen below with three bedrooms and the family bathroom above.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 3b 5p two storey dwelling 93 m2, built-in storage 2.5 m2",
      "GOV.UK, same standard: double bedrooms at least 11.5 m2, single bedrooms at least 7.5 m2 and 2.15 m wide",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 1.8, 1.4, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.8, 4.0, { windows: 2 }),
      room("living", "dining", "Dining", 3.4, 2.8, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.4, 2.8, { windows: 1 }),
      room("wet", "toilet", "WC", 1.8, 1.2),
      room("service", "store", "Understair Store", 1.6, 1.0),
      room("service", "staircase", "Staircase", 2.6, 1.0, { doors: 0 }),
      room("bedroom", "bedroom", "Master Bedroom", 4.0, 3.2, { windows: 2 }),
      room("bedroom", "bedroom", "Bedroom 2", 3.6, 3.2, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.2, 2.6, { windows: 1 }),
      room("wet", "bathroom", "Family Bathroom", 2.4, 1.8),
      room("service", "corridor", "Landing", 2.8, 1.1, { doors: 0 }),
    ],
  },
  "3br-penthouse": {
    basis:
      "A three bedroom five person penthouse on one storey: the England space standard sets 86 m2 gross internal area for that occupancy on a single floor, with a generous living space and a terrace in place of a garden.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 3b 5p one storey dwelling 86 m2, built-in storage 2.5 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, singles at least 7.5 m2 and 2.15 m wide",
    ],
    rooms: [
      room("service", "corridor", "Entrance Hall", 2.6, 1.3, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.4, 3.4, { windows: 3 }),
      room("living", "dining", "Dining", 3.2, 2.6, { windows: 2 }),
      room("kitchen", "kitchen", "Kitchen", 3.2, 2.6, { windows: 2 }),
      room("bedroom", "bedroom", "Master Bedroom", 4.0, 3.2, { windows: 2 }),
      room("wet", "bathroom", "Master Bath", 2.2, 1.7),
      room("bedroom", "bedroom", "Bedroom 2", 3.6, 3.2, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.2, 2.6, { windows: 1 }),
      room("wet", "bathroom", "Family Bathroom", 2.2, 1.7),
      room("wet", "toilet", "WC", 1.8, 1.2),
      room("service", "store", "Store", 1.6, 1.0),
      room("living", "balcony", "Terrace", 3.6, 1.6, { doors: 1, windows: 0 }),
    ],
  },
  // Batch three: the remaining residential types the England space standard
  // describes, including the one storey bungalow and the three storey
  // townhouse, so the storey count matches the type rather than a house shape
  // borrowed from the bungalow.
  "1br-bungalow": {
    basis:
      "A one bedroom two person bungalow: the England space standard sets 50 m2 gross internal area on one storey, with a double bedroom of at least 11.5 m2 and 1.5 m2 of built-in storage.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 1b 2p one storey dwelling 50 m2, built-in storage 1.5 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, first double at least 2.75 m wide, every other double at least 2.55 m wide",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.2, 1.5, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.0, 3.6, { windows: 2 }),
      room("living", "dining", "Dining", 2.8, 2.4, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.0, 2.4, { windows: 1 }),
      room("bedroom", "bedroom", "Master Bedroom", 3.8, 3.1, { windows: 2 }),
      room("wet", "bathroom", "Bathroom", 2.2, 1.8),
      room("service", "store", "Store", 1.6, 1.0),
    ],
  },
  "2br-terrace": {
    basis:
      "A two bedroom four person terraced house over two storeys: the England space standard sets 79 m2 gross internal area, with two doubles of at least 11.5 m2 and 2.0 m2 of built-in storage.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 2b 4p two storey dwelling 79 m2, built-in storage 2.0 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, first double at least 2.75 m wide, every other double at least 2.55 m wide",
    ],
    rooms: [
      room("service", "corridor", "Entrance Hall", 2.2, 1.3, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.8, 4.0, { windows: 2 }),
      room("living", "dining", "Dining", 3.4, 2.8, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.4, 2.8, { windows: 1 }),
      room("wet", "toilet", "WC", 1.6, 1.2),
      room("service", "staircase", "Staircase", 2.6, 1.0, {
        doors: 0,
        windows: 0,
      }),
      room("bedroom", "bedroom", "Master Bedroom", 3.9, 3.0, { windows: 2 }),
      room("bedroom", "bedroom", "Bedroom 2", 3.4, 3.4, { windows: 1 }),
      room("wet", "bathroom", "Bathroom", 2.2, 1.7),
      room("service", "corridor", "Landing", 2.6, 1.0, {
        doors: 0,
        windows: 1,
      }),
    ],
  },
  "2br-duplex": {
    basis:
      "A two bedroom four person duplex over two storeys, the same brief as the terraced house at 79 m2 gross internal area under the England space standard, with the second bedroom and its bathroom on the upper floor.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 2b 4p two storey dwelling 79 m2, built-in storage 2.0 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, first double at least 2.75 m wide, every other double at least 2.55 m wide",
    ],
    rooms: [
      room("service", "corridor", "Entrance Hall", 2.2, 1.3, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.8, 4.0, { windows: 2 }),
      room("living", "dining", "Dining", 3.4, 2.8, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.4, 2.8, { windows: 1 }),
      room("wet", "toilet", "WC", 1.6, 1.2),
      room("service", "staircase", "Staircase", 2.6, 1.0, {
        doors: 0,
        windows: 0,
      }),
      room("service", "store", "Store", 1.8, 1.0),
      room("bedroom", "bedroom", "Master Bedroom", 3.9, 3.0, { windows: 2 }),
      room("bedroom", "bedroom", "Bedroom 2", 3.4, 3.4, { windows: 1 }),
      room("wet", "bathroom", "Bathroom", 2.2, 1.7),
      room("service", "corridor", "Landing", 2.6, 1.0, {
        doors: 0,
        windows: 1,
      }),
    ],
  },
  "2br-maisonette": {
    basis:
      "A two bedroom four person maisonette over two storeys, entered at ground level with the living rooms below and the bedrooms above: 79 m2 gross internal area under the England space standard.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 2b 4p two storey dwelling 79 m2, built-in storage 2.0 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, first double at least 2.75 m wide, every other double at least 2.55 m wide",
    ],
    rooms: [
      room("service", "corridor", "Entrance Hall", 2.0, 1.2, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 5.0, 4.0, { windows: 2 }),
      room("living", "dining", "Dining", 3.0, 2.6, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.2, 2.8, { windows: 1 }),
      room("wet", "toilet", "WC", 1.6, 1.2),
      room("service", "staircase", "Staircase", 2.6, 1.0, {
        doors: 0,
        windows: 0,
      }),
      room("service", "store", "Store", 1.6, 1.0),
      room("bedroom", "bedroom", "Master Bedroom", 3.9, 3.0, { windows: 2 }),
      room("bedroom", "bedroom", "Bedroom 2", 3.4, 3.4, { windows: 1 }),
      room("wet", "bathroom", "Bathroom", 2.2, 1.7),
      room("service", "corridor", "Landing", 2.6, 1.0, {
        doors: 0,
        windows: 1,
      }),
    ],
  },
};

/** The researched programme for a catalogue type, when one has been authored. */
export function researchedRoomsFor(typeKey: string): ProgrammeRoom[] | null {
  return RESEARCHED_PROGRAMMES[typeKey]?.rooms ?? null;
}

/** The source note for a researched type, for the plan page to cite. */
export function researchFor(typeKey: string): ResearchedProgramme | null {
  return RESEARCHED_PROGRAMMES[typeKey] ?? null;
}

/**
 * Types whose schedule is the owner's own sample rather than a published
 * source. They are listed so that "no research entry" always means "nobody has
 * looked at this type", never "this one was skipped quietly".
 */
export const SAMPLE_BASED_PROGRAMMES: Record<string, { note: string }> = {
  "2br-bungalow": {
    note:
      "The plans are drawn from the owner-supplied 3 bedroom bungalow plan adapted to two bedrooms (see reference-plans.ts), so the two bungalow types match. No researched programme is authored, because it would replace the drawing the owner asked for.",
  },
};

/** Types still on the zoned packer: neither researched nor sample-based. */
export function unresearchedTypes(allKeys: string[]): string[] {
  return allKeys.filter(
    (key) => !RESEARCHED_PROGRAMMES[key] && !SAMPLE_BASED_PROGRAMMES[key],
  );
}
