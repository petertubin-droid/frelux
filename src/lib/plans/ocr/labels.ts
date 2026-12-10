/**
 * What a drawing calls a room, and what this site calls it.
 *
 * A plan from Lagos says "parlour"; one from Leeds says "lounge"; one from
 * Munich says "Wohnzimmer". The vocabulary is matched longest-first so "master
 * bed room" becomes a bedroom rather than a room called "master", and every
 * entry maps to a space type the estimators already understand, so a room read
 * off a photo is measured by the same rules as one drawn by hand.
 */

export interface LabelMatch {
  spaceType: string;
  displayName: string;
  /** The phrase that matched, in the drawing's own words. */
  phrase: string;
}

interface Entry extends LabelMatch {
  patterns: RegExp[];
}

const ENTRIES: Entry[] = [
  {
    spaceType: "bedroom",
    displayName: "Bedroom",
    phrase: "bedroom",
    patterns: [
      /\bmaster\s*(?:bed\s*room|bedroom|suite)\b/,
      /\b(?:guest|second|third|fourth|kids?|children'?s?|boy'?s?|girl'?s?)\s*(?:bed\s*room|bedroom)\b/,
      /\bbed\s*room\b/,
      /\bbedroom\b/,
      /\bschlafzimmer\b/,
      /\bchambre\b/,
    ],
  },
  {
    spaceType: "living_room",
    displayName: "Living Room",
    phrase: "living room",
    patterns: [
      /\bliving\s*(?:room|area)\b/,
      /\bsitting\s*room\b/,
      /\blounge\b/,
      /\bparlou?r\b/,
      /\bwohnzimmer\b/,
      /\bsalon\b/,
    ],
  },
  {
    spaceType: "dining",
    displayName: "Dining",
    phrase: "dining",
    patterns: [/\bdining\s*(?:room|area)?\b/, /\besszimmer\b/],
  },
  {
    spaceType: "kitchen",
    displayName: "Kitchen",
    phrase: "kitchen",
    patterns: [/\bkitchen\b/, /\bkitchenette\b/, /\bküche\b/, /\bcuisine\b/],
  },
  {
    spaceType: "bathroom",
    displayName: "Bathroom",
    phrase: "bathroom",
    patterns: [
      /\bbath\s*room\b/,
      /\bbathroom\b/,
      /\bshower\s*room\b/,
      /\bbath\b/,
      /\bbadezimmer\b/,
      /\bsalle\s*de\s*bain\b/,
    ],
  },
  {
    spaceType: "toilet",
    displayName: "Toilet",
    phrase: "toilet",
    patterns: [/\btoilet\b/, /\bw\.?c\.?\b/, /\blavatory\b/, /\bpowder\s*room\b/],
  },
  {
    spaceType: "corridor",
    displayName: "Corridor",
    phrase: "corridor",
    patterns: [/\bcorridor\b/, /\bhall\s*way\b/, /\bhallway\b/, /\bpassage\b/, /\bflur\b/],
  },
  {
    spaceType: "staircase",
    displayName: "Staircase",
    phrase: "staircase",
    patterns: [/\bstair\s*case\b/, /\bstaircase\b/, /\bstairs?\b/, /\btreppe\b/],
  },
  {
    spaceType: "store",
    displayName: "Store",
    phrase: "store",
    patterns: [
      /\bstore\s*room\b/,
      /\bstoreroom\b/,
      /\bstore\b/,
      /\bstorage\b/,
      /\bpantry\b/,
      /\blarder\b/,
      /\bspeisekammer\b/,
    ],
  },
  {
    spaceType: "office",
    displayName: "Office",
    phrase: "office",
    patterns: [/\bstudy\b/, /\boffice\b/, /\bbureau\b/, /\barbeitszimmer\b/],
  },
  {
    spaceType: "garage",
    displayName: "Garage",
    phrase: "garage",
    patterns: [/\bgarage\b/, /\bcar\s*port\b/, /\bcarport\b/],
  },
  {
    spaceType: "balcony",
    displayName: "Balcony",
    phrase: "balcony",
    patterns: [/\bbalcony\b/, /\bbalkon\b/, /\bterrace\b/, /\bterrasse\b/],
  },
  {
    spaceType: "veranda",
    displayName: "Veranda",
    phrase: "veranda",
    patterns: [/\bveran?dah?\b/, /\bporch\b/, /\bpatio\b/],
  },
  {
    spaceType: "other",
    displayName: "Utility",
    phrase: "utility",
    patterns: [/\butility\b/, /\blaundry\b/, /\bwash\s*room\b/],
  },
];

/** Phrases a plan uses for a space, longest first so the best match wins. */
export function matchLabel(text: string): LabelMatch | null {
  const haystack = ` ${String(text ?? "").toLowerCase().replace(/[^a-zäöüß'.\s]/g, " ").replace(/\s+/g, " ").trim()} `;
  if (haystack.trim().length === 0) return null;
  let best: { entry: Entry; length: number } | null = null;
  for (const entry of ENTRIES) {
    for (const pattern of entry.patterns) {
      const hit = haystack.match(pattern);
      if (!hit) continue;
      const length = hit[0].length;
      if (!best || length > best.length) best = { entry, length };
    }
  }
  if (!best) return null;
  return {
    spaceType: best.entry.spaceType,
    displayName: best.entry.displayName,
    phrase: best.entry.phrase,
  };
}

/** Every phrase the vocabulary understands, for the review screen's legend. */
export function knownLabelPhrases(): string[] {
  return ENTRIES.map((entry) => entry.displayName);
}
