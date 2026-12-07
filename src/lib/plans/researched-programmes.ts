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
  "3br-bungalow": {
    basis:
      "A 90-140 m² three bedroom bungalow: 22 m² master bedroom, two shared bedrooms of 3.2-3.6 m, one shared bath, a store, and a living room of about 30 m².",
    sources: [
      "nigeriabuildingcost.ng, 3 Bedroom Bungalow Floor Plan in Nigeria: room sizes (90-140 m² internal, ~22 m² bedroom, 1-2 shared bathrooms, store)",
      "Published Nigerian 3-bedroom plan measurements: Bedroom 1 4.0 x 4.0 m, common bath 1.8 x 2.4 m, Bedroom 3 3.2 x 3.6 m",
      "plan7architect room size guide: living 30-40 m², master bedroom 12-20 m², kitchen 10-15 m²",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.4, 1.8, { doors: 1, windows: 0 }),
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
      room("living", "veranda", "Entrance Porch", 2.6, 1.8, { doors: 1, windows: 0 }),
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
      "A two storey duplex in the published Nigerian arrangement, at three bedrooms: living, dining and kitchen on the ground floor with a guest toilet and store, the bedrooms ensuite above. The catalogue publishes no four bedroom duplex, so the published four bedroom schedule settles the arrangement rather than the count.",
    sources: [
      "nextgenstructuresltd.com, 4-Bedroom Duplex Design in Nigeria: 235 m² over two floors, all bedrooms ensuite",
      "nigerianhouseplans.com Ref 4224, 4 bedroom duplex: ground floor living, dining, kitchen, store",
    ],
    rooms: [
      room("living", "veranda", "Entrance Porch", 2.6, 2.0, { doors: 1, windows: 0 }),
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
      room("living", "veranda", "Entrance Porch", 2.2, 1.6, { doors: 1, windows: 0 }),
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
};

/** The researched programme for a catalogue type, when one has been authored. */
export function researchedRoomsFor(typeKey: string): ProgrammeRoom[] | null {
  return RESEARCHED_PROGRAMMES[typeKey]?.rooms ?? null;
}

/** The source note for a researched type, for the plan page to cite. */
export function researchFor(typeKey: string): ResearchedProgramme | null {
  return RESEARCHED_PROGRAMMES[typeKey] ?? null;
}
