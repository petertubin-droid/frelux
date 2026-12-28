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
  "4br-bungalow": {
    basis:
      "A four bedroom bungalow: the three bedroom schedule plus a fourth bedroom and a second shared bath, with a wider living room.",
    sources: [
      "nigeriabuildingcost.ng, 3 Bedroom Bungalow Floor Plan in Nigeria (the 3-bed schedule extended to four bedrooms)",
      "plan7architect room size guide: living 30-40 m², master bedroom 12-20 m², kitchen 10-15 m²",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.6, 1.8, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 6.6, 5.2, { windows: 3 }),
      room("living", "dining", "Dining", 4.4, 3.6, { windows: 2 }),
      room("kitchen", "kitchen", "Kitchen", 4.0, 3.2, { windows: 2 }),
      room("bedroom", "bedroom", "Master Bedroom", 4.2, 4.0, { windows: 2 }),
      room("wet", "bathroom", "Master Bath", 2.4, 1.8),
      room("bedroom", "bedroom", "Bedroom 2", 3.8, 3.6, { windows: 2 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.6, 3.4, { windows: 2 }),
      room("bedroom", "bedroom", "Bedroom 4", 3.6, 3.2, { windows: 2 }),
      room("wet", "bathroom", "Common Bath", 2.6, 1.8),
      room("wet", "toilet", "Guest Toilet", 1.8, 1.2),
      room("service", "store", "Store", 2.4, 1.8),
      room("service", "corridor", "Corridor", 8.0, 1.5, { doors: 0 }),
    ],
  },
  "3br-duplex": {
    basis:
      "A two storey duplex in the published Nigerian arrangement, at three bedrooms: living, dining and kitchen on the ground floor with a guest toilet and store, the bedrooms ensuite above. The published four bedroom schedule settles the arrangement; the 4br-duplex entry below carries its count.",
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
  "4br-duplex": {
    basis:
      "A two storey four bedroom duplex in the published Nigerian arrangement: living, dining and kitchen on the ground floor with a guest toilet and store, four ensuite bedrooms above off the landing.",
    sources: [
      "nextgenstructuresltd.com, 4-Bedroom Duplex Design in Nigeria: 235 m² over two floors, all bedrooms ensuite",
      "nigerianhouseplans.com Ref 4224, 4 bedroom duplex: ground floor living, dining, kitchen, store",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.8, 2.0, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 7.0, 5.6, { windows: 3 }),
      room("living", "dining", "Dining", 4.8, 4.0, { windows: 2 }),
      room("kitchen", "kitchen", "Kitchen", 4.4, 3.6, { windows: 2 }),
      room("wet", "toilet", "Guest Toilet", 1.8, 1.2),
      room("service", "store", "Store", 2.4, 1.8),
      room("service", "staircase", "Staircase", 3.6, 1.5, { doors: 0 }),
      room("bedroom", "bedroom", "Master Bedroom", 4.8, 4.4, { windows: 2 }),
      room("wet", "bathroom", "Master Bath", 2.8, 2.0),
      room("bedroom", "bedroom", "Bedroom 2", 4.0, 3.8, { windows: 2 }),
      room("wet", "bathroom", "Ensuite 2", 2.2, 1.8),
      room("bedroom", "bedroom", "Bedroom 3", 4.0, 3.6, { windows: 2 }),
      room("wet", "bathroom", "Ensuite 3", 2.2, 1.8),
      room("bedroom", "bedroom", "Bedroom 4", 3.8, 3.6, { windows: 2 }),
      room("wet", "bathroom", "Ensuite 4", 2.2, 1.8),
      room("service", "corridor", "Landing", 6.0, 2.0, { doors: 0 }),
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
  "4br-semi-detached": {
    basis:
      "A four bedroom six person semi-detached house over two storeys: the England space standard sets 106 m2 gross internal area, with a master bedroom, three further bedrooms and two bathrooms.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 4b 6p two storey dwelling 106 m2, built-in storage 3.0 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, first double at least 2.75 m wide, singles at least 7.5 m2",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.0, 1.4, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.6, 3.8, { windows: 2 }),
      room("living", "dining", "Dining", 3.4, 2.8, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.6, 2.8, { windows: 2 }),
      room("wet", "toilet", "WC", 1.8, 1.2),
      room("service", "store", "Store", 1.8, 1.1),
      room("service", "staircase", "Staircase", 2.8, 1.1, { doors: 0 }),
      room("bedroom", "bedroom", "Master Bedroom", 4.0, 3.4, { windows: 2 }),
      room("wet", "bathroom", "Ensuite", 2.2, 1.8),
      room("bedroom", "bedroom", "Bedroom 2", 3.8, 3.2, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.4, 3.0, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 4", 3.2, 2.6, { windows: 1 }),
      room("wet", "bathroom", "Family Bathroom", 2.6, 1.9),
      room("service", "corridor", "Landing", 3.0, 1.1, { doors: 0 }),
    ],
  },
  "5br-duplex": {
    basis:
      "A five bedroom seven person duplex over two storeys: the England space standard sets 119 m2 gross internal area, which this programme follows while keeping the Nigerian duplex arrangement of living and kitchen below, bedrooms above.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 5b 7p two storey dwelling 119 m2, built-in storage 3.5 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, singles at least 7.5 m2 and 2.15 m wide",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.2, 1.6, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.8, 4.0, { windows: 3 }),
      room("living", "dining", "Dining", 3.4, 2.8, { windows: 2 }),
      room("kitchen", "kitchen", "Kitchen", 3.4, 2.8, { windows: 2 }),
      room("wet", "toilet", "Guest Toilet", 1.8, 1.2),
      room("service", "store", "Store", 1.8, 1.1),
      room("service", "staircase", "Staircase", 3.0, 1.2, { doors: 0 }),
      room("bedroom", "bedroom", "Master Bedroom", 4.2, 3.6, { windows: 2 }),
      room("wet", "bathroom", "Master Bath", 2.4, 1.8),
      room("bedroom", "bedroom", "Bedroom 2", 3.8, 3.2, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.6, 3.0, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 4", 3.4, 3.0, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 5", 3.2, 2.6, { windows: 1 }),
      room("wet", "bathroom", "Family Bathroom", 2.6, 1.9),
      room("service", "corridor", "Landing", 3.0, 1.1, { doors: 0 }),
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
  studio: {
    basis:
      "A studio flat of one bedspace: the England space standard sets 37 m2 gross internal area where a shower room is provided, with a single bedspace of at least 7.5 m2 and 2.15 m of clear width.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 1b 1p one storey dwelling 37 m2 with shower, built-in storage 1.0 m2",
      "GOV.UK, same standard: a single bedroom or bedspace at least 7.5 m2 and 2.15 m wide",
    ],
    rooms: [
      room("service", "corridor", "Entrance Hall", 2.4, 1.2, {
        doors: 1,
        windows: 0,
      }),
      room("bedroom", "bedroom", "Sleeping Area", 3.5, 2.8, { windows: 1 }),
      room("living", "living_room", "Living Area", 3.6, 3.0, { windows: 2 }),
      room("kitchen", "kitchen", "Kitchen", 2.6, 2.2, { windows: 1 }),
      room("wet", "bathroom", "Shower Room", 2.2, 1.6),
      room("service", "store", "Store", 1.4, 1.0),
      room("living", "balcony", "Balcony", 2.2, 1.2, { doors: 1, windows: 0 }),
    ],
  },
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
  "4br-townhouse": {
    basis:
      "A four bedroom six person townhouse over three storeys: the England space standard sets 112 m2 gross internal area, with the living space on the ground floor and the bedrooms over the two upper floors.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 4b 6p three storey dwelling 112 m2, built-in storage 3.0 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, first double at least 2.75 m wide, every other double at least 2.55 m wide",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.0, 1.4, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.6, 3.8, { windows: 2 }),
      room("living", "dining", "Dining", 3.4, 2.8, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.6, 2.8, { windows: 2 }),
      room("wet", "toilet", "WC", 1.8, 1.2),
      room("service", "store", "Store", 1.8, 1.1),
      room("service", "staircase", "Staircase", 2.8, 1.1, { doors: 0 }),
      room("bedroom", "bedroom", "Master Bedroom", 4.0, 3.4, { windows: 2 }),
      room("wet", "bathroom", "Ensuite", 2.2, 1.8),
      room("bedroom", "bedroom", "Bedroom 2", 3.8, 3.2, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.4, 3.0, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 4", 3.2, 2.6, { windows: 1 }),
      room("wet", "bathroom", "Family Bathroom", 2.6, 1.9),
      room("service", "corridor", "Landing", 3.0, 1.1, { doors: 0 }),
    ],
  },
  "4br-terrace": {
    basis:
      "A four bedroom six person terraced house over two storeys, the same brief as the semi-detached house at 106 m2 gross internal area under the England space standard, with party walls on both sides.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 4b 6p two storey dwelling 106 m2, built-in storage 3.0 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, first double at least 2.75 m wide, every other double at least 2.55 m wide",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.0, 1.4, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.6, 3.8, { windows: 2 }),
      room("living", "dining", "Dining", 3.4, 2.8, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.6, 2.8, { windows: 2 }),
      room("wet", "toilet", "WC", 1.8, 1.2),
      room("service", "store", "Store", 1.8, 1.1),
      room("service", "staircase", "Staircase", 2.8, 1.1, { doors: 0 }),
      room("bedroom", "bedroom", "Master Bedroom", 4.0, 3.4, { windows: 2 }),
      room("wet", "bathroom", "Ensuite", 2.2, 1.8),
      room("bedroom", "bedroom", "Bedroom 2", 3.8, 3.2, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.4, 3.0, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 4", 3.2, 2.6, { windows: 1 }),
      room("wet", "bathroom", "Family Bathroom", 2.6, 1.9),
      room("service", "corridor", "Landing", 3.0, 1.1, { doors: 0 }),
    ],
  },
  "5br-detached": {
    basis:
      "A five bedroom six person detached house over two storeys: the England space standard sets 110 m2 gross internal area, with the master and its bathroom on the upper floor and four further bedrooms.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 5b 6p two storey dwelling 110 m2, built-in storage 3.5 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, first double at least 2.75 m wide, every other double at least 2.55 m wide",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.2, 1.5, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.6, 4.0, { windows: 2 }),
      room("living", "dining", "Dining", 3.2, 2.8, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.2, 2.8, { windows: 1 }),
      room("wet", "toilet", "WC", 1.6, 1.2),
      room("service", "staircase", "Staircase", 2.8, 1.0, {
        doors: 0,
        windows: 0,
      }),
      room("bedroom", "bedroom", "Master Bedroom", 4.2, 3.0, { windows: 2 }),
      room("wet", "bathroom", "Master Bath", 2.2, 1.8),
      room("bedroom", "bedroom", "Bedroom 2", 3.6, 3.4, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.4, 3.4, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 4", 3.2, 3.0, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 5", 3.0, 2.8, { windows: 1 }),
      room("wet", "bathroom", "Bathroom", 2.4, 1.8),
      room("service", "corridor", "Landing", 2.8, 1.0, {
        doors: 0,
        windows: 1,
      }),
    ],
  },
  "6br-mansion": {
    basis:
      "A six bedroom eight person detached house over two storeys: the England space standard sets 123 m2 gross internal area, with two bathrooms serving the five further bedrooms and a master suite of its own.",
    sources: [
      "GOV.UK, Technical housing standards - nationally described space standard, Table 1: 6b 7p two storey dwelling 123 m2, built-in storage 4.0 m2",
      "GOV.UK, same standard: doubles at least 11.5 m2, first double at least 2.75 m wide, every other double at least 2.55 m wide",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.4, 1.6, {
        doors: 1,
        windows: 0,
      }),
      room("living", "living_room", "Living Room", 4.8, 4.0, { windows: 2 }),
      room("living", "dining", "Dining", 3.4, 2.8, { windows: 1 }),
      room("kitchen", "kitchen", "Kitchen", 3.4, 2.8, { windows: 1 }),
      room("wet", "toilet", "WC", 1.6, 1.2),
      room("service", "staircase", "Staircase", 3.0, 1.2, {
        doors: 0,
        windows: 0,
      }),
      room("bedroom", "bedroom", "Master Bedroom", 4.2, 3.0, { windows: 2 }),
      room("wet", "bathroom", "Master Bath", 2.4, 1.8),
      room("bedroom", "bedroom", "Bedroom 2", 3.6, 3.4, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 3", 3.4, 3.4, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 4", 3.2, 3.0, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 5", 3.0, 2.8, { windows: 1 }),
      room("bedroom", "bedroom", "Bedroom 6", 2.9, 2.8, { windows: 1 }),
      room("wet", "bathroom", "Bathroom", 2.6, 1.8),
      room("service", "corridor", "Landing", 3.0, 1.2, {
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
 * The commercial and institutional set.
 *
 * These buildings are measured, not lived in, so the brief is a working
 * schedule: the trading or service floor, the back-of-house that supports it,
 * and the sanitary provision the use requires. Figures are the published
 * planning norms for each use, and each entry names the norm it follows. Where a
 * figure is a per-seat or per-person allowance rather than a room dimension, the
 * basis says so, because a planning allowance is not a drawing.
 */
const COMMERCIAL_PROGRAMMES: Record<string, ResearchedProgramme> = {
  "office-suite": {
    basis:
      "A small office suite at roughly 100 sq ft (9.3 m²) per person all-in, with a 37-46 m² reception and meeting and manager's rooms off the open floor.",
    sources: [
      "Office Space Planning Guide: 100 sq ft per employee, 150-250 sq ft all-in per person",
      "Standard office dimensions for a ~9,000 sq ft floor: reception 400-500 sq ft",
      "dimensions.com, private office suite: 3.66-5.18 m wide by 6.1-7.92 m deep",
    ],
    rooms: [
      room("commercial", "other", "Open Office", 8.0, 6.0, { windows: 4 }),
      room("commercial", "office", "Meeting Room", 4.2, 3.2, { windows: 1 }),
      room("commercial", "office", "Manager's Office", 3.8, 3.2, { windows: 1 }),
      room("commercial", "other", "Reception", 4.4, 3.0, { windows: 2 }),
      room("wet", "toilet", "Toilet & Bath", 2.2, 1.6, { quantity: 2 }),
      room("service", "corridor", "Corridor", 8.0, 1.5, { doors: 0 }),
      room("service", "store", "Store", 2.0, 1.6),
    ],
  },
  "shop-unit": {
    basis:
      "A mall or street shop unit in the 17-84 m² range Nigerian units are let in, with the trading floor to the front, a counter, a store and a personal restroom.",
    sources: [
      "Nigerian mall shop unit schedules: available units 17-84 m²; ground floor shop of 42-160 m² with personal restroom",
      "Shop unit listings: 3.6 x 2.5 m kiosk to 54 m² unit with restroom",
    ],
    rooms: [
      room("commercial", "other", "Shop Floor", 6.0, 4.0, { windows: 2 }),
      room("commercial", "other", "Counter Area", 2.4, 1.2, { doors: 0 }),
      room("service", "store", "Store", 2.4, 2.0),
      room("wet", "toilet", "Restroom", 1.8, 1.2),
    ],
  },
  "school-block": {
    basis:
      "A classroom block: classrooms at the 1.4-1.8 m² per pupil a 30-pupil class needs, a staff room, and the sanitary block a school day requires.",
    sources: [
      "Classroom planning norms: 1.4-1.8 m² per pupil for a standard classroom",
      "School building schedules: staff room and separate boys' and girls' sanitary blocks",
    ],
    rooms: [
      room("commercial", "other", "Classroom", 7.2, 6.0, { quantity: 3, windows: 4 }),
      room("commercial", "office", "Staff Room", 5.0, 4.0, { windows: 2 }),
      room("wet", "toilet", "Pupils' Toilet", 3.0, 2.0, { quantity: 2 }),
      room("service", "corridor", "Corridor", 12.0, 2.0, { doors: 0 }),
      room("service", "store", "Store", 2.4, 1.8),
    ],
  },
  clinic: {
    basis:
      "A small clinic: two consultation rooms, a treatment room, a waiting area, a records office and a sanitary room, the schedule a primary care building carries.",
    sources: [
      "Clinic layouts: consultation room ~9-12 m², treatment and recovery rooms 18 m² and up",
      "Clinic space schedules: waiting area, records office, sanitary provision",
    ],
    rooms: [
      room("commercial", "other", "Waiting Area", 4.8, 4.0, { windows: 2 }),
      room("commercial", "office", "Consultation Room", 3.6, 3.0, { quantity: 2, windows: 1 }),
      room("commercial", "other", "Treatment Room", 4.2, 3.6, { windows: 1 }),
      room("commercial", "office", "Records Office", 3.0, 2.4),
      room("wet", "toilet", "Sanitary Room", 2.2, 1.8),
      room("service", "corridor", "Corridor", 6.0, 1.5, { doors: 0 }),
    ],
  },
  warehouse: {
    basis:
      "A storage shed: one clear-span store, a loading bay, an office for the paperwork and a staff restroom.",
    sources: [
      "Warehouse planning norms: clear-span storage with a loading bay and a small administration office",
      "Industrial shed schedules: office and sanitary provision off the main store",
    ],
    rooms: [
      room("commercial", "other", "Storage Floor", 14.0, 9.0, { windows: 2 }),
      room("commercial", "other", "Loading Bay", 6.0, 4.0, { doors: 2, windows: 0 }),
      room("commercial", "office", "Office", 3.6, 3.0, { windows: 1 }),
      room("wet", "toilet", "Restroom", 1.8, 1.4),
    ],
  },
  "guest-house": {
    basis:
      "A guest house: standard rooms with ensuite bathrooms off a corridor, plus a reception and a breakfast room.",
    sources: [
      "Guest house schedules: standard ensuite rooms off a central corridor",
      "Hotel room planning norms: 12-20 m² bedroom, 3-5 m² ensuite",
    ],
    rooms: [
      room("commercial", "other", "Reception", 4.0, 3.0, { windows: 2 }),
      room("bedroom", "bedroom", "Guest Room", 4.0, 3.4, { quantity: 4, windows: 2 }),
      room("wet", "bathroom", "Ensuite", 2.0, 1.6, { quantity: 4 }),
      room("living", "dining", "Breakfast Room", 5.0, 3.6, { windows: 2 }),
      room("service", "corridor", "Corridor", 12.0, 1.5, { doors: 0 }),
      room("service", "store", "Store", 2.4, 1.8),
    ],
  },
  "place-of-worship": {
    basis:
      "A worship hall: one assembly hall with a raised platform, a vestry, a crèche and sanitary provision.",
    sources: [
      "Place of worship schedules: assembly hall with platform, vestry and crèche",
      "Assembly occupancy planning: hall sized from the seated congregation",
    ],
    rooms: [
      room("commercial", "other", "Assembly Hall", 14.0, 9.0, { windows: 6 }),
      room("commercial", "other", "Platform", 5.0, 3.0, { doors: 1, windows: 0 }),
      room("commercial", "office", "Vestry", 3.6, 3.0, { windows: 1 }),
      room("commercial", "other", "Crèche", 3.6, 3.0, { windows: 1 }),
      room("wet", "toilet", "Toilet", 2.4, 1.8, { quantity: 2 }),
      room("service", "store", "Store", 2.4, 1.8),
    ],
  },
  "mixed-use-block": {
    basis:
      "A two storey mixed use block: shops and a lobby at ground level with a one bedroom flat above, the arrangement Nigerian mixed use plots are built in. The flat is one bedroom because the catalogue draws one flat floor over two shop bays, and a second bedroom could not reach the flat's lobby.",
    sources: [
      "Nigerian mixed use schedules: ground floor shops with residential flats above",
      "Shop unit schedules: 17-84 m² let units with restrooms",
    ],
    rooms: [
      room("commercial", "other", "Shop Floor", 6.0, 4.0, { quantity: 2, windows: 2 }),
      room("commercial", "other", "Entrance Lobby", 3.6, 2.4, { doors: 1, windows: 0 }),
      room("living", "living_room", "Flat Living Room", 5.4, 4.2, { windows: 2 }),
      room("kitchen", "kitchen", "Flat Kitchen", 3.0, 2.6, { windows: 1 }),
      // The flat's rooms open off its own lobby, not straight off the stair:
      // a bedroom with no way to the hall is a room nobody can use.
      room("service", "corridor", "Flat Lobby", 4.2, 1.5, { doors: 0 }),
      room("bedroom", "bedroom", "Flat Bedroom", 3.8, 3.2, { windows: 1 }),
      room("wet", "bathroom", "Flat Bath", 2.0, 1.6),
      room("service", "staircase", "Stair", 3.0, 2.4, { doors: 0 }),
    ],
  },
  restaurant: {
    basis:
      "A full service restaurant: dining at 1.1-1.4 m² per seat, a kitchen of roughly a third of the dining area, a bar, stores and toilets.",
    sources: [
      "Restaurant seating norms: 12-15 sq ft per seat full service, 18-20 sq ft fine dining",
      "Restaurant space schedules: dining, kitchen, bar, stores and toilets",
    ],
    rooms: [
      room("living", "dining", "Dining Area", 9.0, 6.0, { windows: 4 }),
      room("kitchen", "kitchen", "Kitchen", 6.0, 4.0, { windows: 2 }),
      room("commercial", "other", "Bar", 4.0, 2.4, { windows: 1 }),
      room("wet", "toilet", "Toilet", 2.2, 1.8, { quantity: 2 }),
      room("service", "store", "Dry Store", 2.4, 2.0),
      room("service", "store", "Cold Room", 2.4, 2.0),
    ],
  },
  supermarket: {
    basis:
      "A neighbourhood supermarket: a trading floor at roughly 72 percent of the building, with back-of-house, checkout, storage and sanitary provision making up the rest.",
    sources: [
      "Supermarket area plans: trading 72 percent, non-trade 28 percent",
      "Grocery store schedules: checkout, storage, staff and sanitary rooms",
    ],
    rooms: [
      room("commercial", "other", "Sales Floor", 12.0, 9.0, { windows: 3 }),
      room("commercial", "other", "Checkout", 6.0, 2.0, { doors: 0 }),
      room("service", "store", "Stock Room", 4.0, 3.0),
      room("commercial", "office", "Manager's Office", 3.0, 2.4),
      room("wet", "toilet", "Staff Toilet", 2.0, 1.6, { quantity: 2 }),
    ],
  },
  showroom: {
    basis:
      "A product showroom: one glazed display floor with a sales desk, a small office, a store and a restroom.",
    sources: [
      "Showroom planning norms: display floor to the frontage, office and store behind",
      "Retail unit schedules: sales desk, store and staff sanitary provision",
    ],
    rooms: [
      room("commercial", "other", "Display Floor", 10.0, 7.0, { windows: 4 }),
      room("commercial", "other", "Sales Desk", 3.0, 1.6, { doors: 0 }),
      room("commercial", "office", "Office", 3.0, 2.4),
      room("service", "store", "Store", 2.6, 2.0),
      room("wet", "toilet", "Restroom", 1.8, 1.4),
    ],
  },
  pharmacy: {
    basis:
      "A pharmacy: a dispensing counter and a medicines store behind it, with a counselling area and a restroom.",
    sources: [
      "Pharmacy schedules: retail counter, secure medicines store, counselling area",
      "Retail unit schedules: store and staff sanitary provision",
    ],
    rooms: [
      room("commercial", "other", "Sales Floor", 5.0, 4.0, { windows: 2 }),
      room("commercial", "other", "Dispensing Counter", 3.0, 1.6, { doors: 0 }),
      room("service", "store", "Medicines Store", 3.0, 2.4),
      room("commercial", "office", "Counselling Area", 2.4, 1.8),
      room("wet", "toilet", "Restroom", 1.8, 1.4),
    ],
  },
  hotel: {
    basis:
      "A small hotel: standard ensuite rooms off a corridor, with a lobby, a restaurant and back-of-house, on the 12-20 m² bedroom norm.",
    sources: [
      "Hotel room planning norms: 12-20 m² bedroom with a 3-5 m² ensuite",
      "Hotel schedules: lobby, restaurant, back-of-house and store",
    ],
    rooms: [
      room("commercial", "other", "Lobby", 6.0, 4.0, { windows: 2 }),
      room("bedroom", "bedroom", "Standard Room", 4.2, 3.6, { quantity: 6, windows: 2 }),
      room("wet", "bathroom", "Ensuite", 2.2, 1.6, { quantity: 6 }),
      room("living", "dining", "Restaurant", 7.0, 5.0, { windows: 3 }),
      room("service", "corridor", "Corridor", 16.0, 1.6, { doors: 0 }),
      room("service", "store", "Store", 3.0, 2.4),
    ],
  },
  "bar-lounge": {
    basis:
      "A bar and lounge: a lounge floor at the 1.1-1.4 m² per seat norm, a bar counter, a kitchen for the small menu, stores and toilets.",
    sources: [
      "Bar and lounge planning norms: seated lounge with a service counter",
      "Restaurant seating norms: 12-15 sq ft per seat full service",
    ],
    rooms: [
      room("commercial", "other", "Lounge", 9.0, 6.0, { windows: 3 }),
      room("commercial", "other", "Bar Counter", 5.0, 2.0, { doors: 0 }),
      room("kitchen", "kitchen", "Kitchen", 4.0, 3.0, { windows: 1 }),
      room("wet", "toilet", "Toilet", 2.2, 1.8, { quantity: 2 }),
      room("service", "store", "Store", 2.4, 2.0),
    ],
  },
  "event-hall": {
    basis:
      "An event hall: one clear assembly floor for seated events, a stage, a catering kitchen, a cloakroom and toilets.",
    sources: [
      "Assembly hall planning: seated floor sized from the event capacity",
      "Event hall schedules: stage, catering kitchen, cloakroom and sanitary provision",
    ],
    rooms: [
      room("commercial", "other", "Event Floor", 16.0, 12.0, { windows: 4 }),
      room("commercial", "other", "Stage", 6.0, 4.0, { doors: 1, windows: 0 }),
      room("kitchen", "kitchen", "Catering Kitchen", 5.0, 3.6, { windows: 2 }),
      room("commercial", "other", "Cloakroom", 3.0, 2.0),
      room("wet", "toilet", "Toilet", 2.4, 1.8, { quantity: 3 }),
      room("service", "store", "Store", 3.0, 2.0),
    ],
  },
  laboratory: {
    basis:
      "A laboratory: one benched lab floor, a sample store, a technician's office, a wash-up and a sanitary room.",
    sources: [
      "Laboratory planning norms: benched working floor with a sample store and wash-up",
      "Laboratory schedules: technician office and sanitary provision",
    ],
    rooms: [
      room("commercial", "other", "Laboratory", 8.0, 6.0, { windows: 3 }),
      room("service", "store", "Sample Store", 3.0, 2.4),
      room("commercial", "office", "Technician's Office", 3.0, 2.6, { windows: 1 }),
      room("service", "other", "Wash-up", 2.4, 2.0),
      room("wet", "toilet", "Toilet", 2.0, 1.6),
    ],
  },
  library: {
    basis:
      "A branch library: open shelving and a reading floor, a reference desk, a store and a sanitary room.",
    sources: [
      "Library planning norms: shelving floor with a reading area and reference desk",
      "Library schedules: store and sanitary provision",
    ],
    rooms: [
      room("commercial", "other", "Reading Room", 10.0, 7.0, { windows: 4 }),
      room("commercial", "other", "Shelving Floor", 6.0, 4.0, { windows: 2 }),
      room("commercial", "office", "Reference Desk", 3.0, 1.6, { doors: 0 }),
      room("service", "store", "Store", 2.6, 2.0),
      room("wet", "toilet", "Toilet", 2.0, 1.6, { quantity: 2 }),
    ],
  },
  "hospital-ward": {
    basis:
      "A ward block: a six-bed ward floor at the 6-8 m² per bed a general ward provides, with a nurses' station, a treatment room and sanitary rooms.",
    sources: [
      "Ward planning norms: 6-8 m² per bed in a general ward, nurses' station to the centre",
      "Ward schedules: treatment room, sluice and sanitary rooms",
    ],
    rooms: [
      room("commercial", "other", "Ward Floor", 11.0, 7.0, { windows: 5 }),
      room("commercial", "other", "Nurses' Station", 3.6, 2.4, { doors: 0 }),
      room("commercial", "other", "Treatment Room", 4.0, 3.0, { windows: 1 }),
      room("service", "other", "Sluice", 2.4, 2.0),
      room("wet", "toilet", "Patients' Bath", 2.6, 2.0, { quantity: 2 }),
    ],
  },
  "hostel-block": {
    basis:
      "A hostel block: student rooms off a corridor with shared bathrooms and a common room, the arrangement halls of residence are built in.",
    sources: [
      "Hostel schedules: study bedrooms off a corridor with shared sanitary blocks",
      "Residential planning norms: 9-12 m² per student room",
    ],
    rooms: [
      room("bedroom", "bedroom", "Student Room", 3.6, 3.0, { quantity: 6, windows: 2 }),
      room("wet", "bathroom", "Shared Bathroom", 3.0, 2.0, { quantity: 2 }),
      room("living", "living_room", "Common Room", 5.0, 4.0, { windows: 3 }),
      room("service", "corridor", "Corridor", 16.0, 1.6, { doors: 0 }),
      room("service", "store", "Store", 2.4, 1.8),
    ],
  },
  "community-hall": {
    basis:
      "A community hall: a multi-purpose floor for meetings and markets, a kitchen, a store and toilets.",
    sources: [
      "Community hall planning: multi-purpose floor with a serving kitchen",
      "Assembly schedules: store and sanitary provision",
    ],
    rooms: [
      room("commercial", "other", "Hall Floor", 12.0, 8.0, { windows: 4 }),
      room("kitchen", "kitchen", "Serving Kitchen", 4.0, 3.0, { windows: 1 }),
      room("commercial", "office", "Committee Room", 3.6, 3.0, { windows: 1 }),
      room("wet", "toilet", "Toilet", 2.2, 1.8, { quantity: 2 }),
      room("service", "store", "Store", 2.6, 2.0),
    ],
  },
  workshop: {
    basis:
      "A workshop: a benched working bay with a clear circulation aisle, a tool store, an office and a restroom.",
    sources: [
      "Workshop planning norms: working bay with an aisle and a tool store",
      "Industrial schedules: office and sanitary provision off the bay",
    ],
    rooms: [
      room("commercial", "other", "Working Bay", 10.0, 6.0, { windows: 3 }),
      room("service", "store", "Tool Store", 3.0, 2.4),
      room("commercial", "office", "Office", 3.0, 2.4, { windows: 1 }),
      room("wet", "toilet", "Restroom", 1.8, 1.4),
    ],
  },
  "factory-shed": {
    basis:
      "A factory shed: one clear-span production floor with a goods door, a plant room, a store and staff facilities.",
    sources: [
      "Factory shed norms: clear-span production floor with goods doors",
      "Industrial schedules: plant room, store and staff sanitary provision",
    ],
    rooms: [
      room("commercial", "other", "Production Floor", 16.0, 10.0, { doors: 2, windows: 4 }),
      room("service", "other", "Plant Room", 4.0, 3.0),
      room("service", "store", "Store", 3.6, 3.0),
      room("wet", "toilet", "Staff Toilet", 2.2, 1.8, { quantity: 2 }),
      room("commercial", "office", "Office", 3.6, 3.0, { windows: 1 }),
    ],
  },
  "cold-store": {
    basis:
      "A cold store: insulated cold rooms off a loading apron, with a machine room and a small office.",
    sources: [
      "Cold store norms: insulated cold rooms with a loading apron and a machine room",
      "Industrial schedules: office and sanitary provision",
    ],
    rooms: [
      room("commercial", "other", "Cold Room", 6.0, 4.0, { quantity: 2, doors: 1, windows: 0 }),
      room("commercial", "other", "Loading Apron", 6.0, 3.0, { doors: 1, windows: 0 }),
      room("service", "other", "Machine Room", 3.0, 2.4),
      room("commercial", "office", "Office", 2.6, 2.0, { windows: 1 }),
    ],
  },
  "poultry-pen": {
    basis:
      "A poultry pen: a deep-litter floor at the stocking density the birds need, with a feed store and an egg room.",
    sources: [
      "Poultry housing norms: deep litter floor at 8-10 birds per m² for broilers",
      "Poultry schedules: feed store, egg room and a footbath at the entry",
    ],
    rooms: [
      room("commercial", "other", "Litter Floor", 14.0, 7.0, { windows: 4 }),
      room("service", "store", "Feed Store", 4.0, 3.0),
      room("service", "store", "Egg Room", 2.6, 2.0),
      room("service", "other", "Footbath Entry", 2.0, 1.2, { doors: 1, windows: 0 }),
    ],
  },
};

Object.assign(RESEARCHED_PROGRAMMES, COMMERCIAL_PROGRAMMES);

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
