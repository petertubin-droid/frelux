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

/**
 * Latin-script phrases are matched on accent-free lower case, so "Küche",
 * "baño" and "séjour" match whether or not the recogniser kept the accent.
 * Chinese, Japanese and Arabic phrases are matched without word boundaries,
 * because those scripts do not separate words with spaces and the recogniser
 * often puts a space between every character.
 */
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
      /\b(?:kinder|gaste|eltern)?schlafzimmer\b/,
      /\bkinderzimmer\b/,
      /\bchambre\b/,
      /\bslaapkamer\b/,
      /\b(?:dormitorio|recamara|habitacion)\b/,
      /\b(?:quarto|suite)\b/,
      /\bcamera(?:\s*da\s*letto)?\b/,
      /主卧|次卧|卧室|寝室|主寝室|洋室|和室/,
      /غرفة\s*نوم|نوم\s*غرفة|غرفة\s*النوم/,
    ],
  },
  {
    spaceType: "living_room",
    displayName: "Living Room",
    phrase: "living room",
    patterns: [
      /\bliving\s*(?:room|area|hall)?\b/,
      /\bsitting\s*(?:room|area)\b/,
      /\b(?:drawing|family|great|reception)\s*room\b/,
      /\blounge\b/,
      /\bparlou?r\b/,
      /\bmajlis\b/,
      /\bwohnzimmer\b/,
      /\bwoonkamer\b/,
      /\b(?:salon|sejour)\b/,
      /\b(?:sala(?:\s*de\s*estar)?|estancia)\b/,
      /\bsoggiorno\b/,
      /\b(?:s?ldk|ld)\b/,
      /客厅|起居室|リビング|居間/,
      /مجلس|صالة|صالون/,
    ],
  },
  {
    spaceType: "dining",
    displayName: "Dining",
    phrase: "dining",
    patterns: [
      /\bdining\s*(?:room|area)?\b/,
      /\besszimmer\b/,
      /\beetkamer\b/,
      /\bsalle\s*a\s*manger\b/,
      /\bcomedor\b/,
      /\bsala\s*de\s*jantar\b/,
      /\bsala\s*da\s*pranzo\b/,
      /\bdk\b/,
      /餐厅|ダイニング/,
      /طعام/,
    ],
  },
  {
    spaceType: "kitchen",
    displayName: "Kitchen",
    phrase: "kitchen",
    patterns: [
      /\bkitchen\b/,
      /\bkitchenette\b/,
      /\bkuche\b/,
      /\bcuisine\b/,
      /\bkeuken\b/,
      /\bcocina\b/,
      /\bcozinha\b/,
      /\bcucina\b/,
      /厨房|キッチン|台所/,
      /مطبخ/,
    ],
  },
  {
    spaceType: "bathroom",
    displayName: "Bathroom",
    phrase: "bathroom",
    patterns: [
      /\bbath\s*room\b/,
      /\bbathroom\b/,
      /\ben[\s-]?suite\b/,
      /\bshower\s*room\b/,
      /\bbath\b/,
      /\bbadezimmer\b/,
      /\bbad\b/,
      /\bbadkamer\b/,
      /\bsalle\s*(?:de\s*bains?|d'?\s*eau)\b/,
      /\bsdb\b/,
      /\bbano(?:\s*completo)?\b/,
      /\b(?:banheiro|casa\s*de\s*banho)\b/,
      /\bbagno\b/,
      /卫生间|浴室|バス|洗面所/,
      /حمام/,
    ],
  },
  {
    spaceType: "toilet",
    displayName: "Toilet",
    phrase: "toilet",
    patterns: [
      /\btoilet\b/,
      /\bw\.?c\.?\b/,
      /\blavatory\b/,
      /\bpowder\s*room\b/,
      /\bmedio\s*bano\b/,
      /\baseo\b/,
      /\blavabo\b/,
      /\bgaste\s*w\.?c\b/,
      /厕所|トイレ/,
      /دورة\s*مياه|مياه\s*دورة/,
    ],
  },
  {
    spaceType: "corridor",
    displayName: "Corridor",
    phrase: "corridor",
    patterns: [
      /\bcorridor\b/,
      /\bhall\s*way\b/,
      /\bhallway\b/,
      /\bentrance\s*hall\b/,
      /\b(?:foyer|lobby)\b/,
      /\bpassage\b/,
      /\b(?:flur|diele)\b/,
      /\boverloop\b/,
      /\b(?:couloir|degagement)\b/,
      /\bpasillo\b/,
      /\bcorredor\b/,
      /\bcorridoio\b/,
      /走廊|过道|廊下|玄関/,
      /ممر/,
    ],
  },
  {
    spaceType: "staircase",
    displayName: "Staircase",
    phrase: "staircase",
    patterns: [
      /\bstair\s*case\b/,
      /\bstaircase\b/,
      /\bstairs?\b/,
      /\btreppe\b/,
      /\btrap\b/,
      /\bescalier\b/,
      /\bescalera\b/,
      /\bescada\b/,
      /\bscala\b/,
      /楼梯|階段/,
      /درج/,
    ],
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
      /\b(?:walk[\s-]?in\s*)?(?:closet|wardrobe)\b/,
      /\bwic\b/,
      /\b(?:speisekammer|abstellraum)\b/,
      /\bberging\b/,
      /\b(?:cellier|rangement|placard)\b/,
      /\b(?:bodega|almacen|despensa)\b/,
      /\bripostiglio\b/,
      /储藏室|储物间|收納|収納|納戸|クローゼット/,
      /مخزن|مستودع/,
    ],
  },
  {
    spaceType: "office",
    displayName: "Office",
    phrase: "office",
    patterns: [
      /\bstudy\b/,
      /\boffice\b/,
      /\bbureau\b/,
      /\barbeitszimmer\b/,
      /\bwerkkamer\b/,
      /\b(?:estudio|oficina|escritorio)\b/,
      /\bstudio\b/,
      /书房|書斎/,
      /مكتب/,
    ],
  },
  {
    spaceType: "garage",
    displayName: "Garage",
    phrase: "garage",
    patterns: [
      /\bgarage\b/,
      /\bcar\s*port\b/,
      /\bcarport\b/,
      /\bcar\s*porch\b/,
      /\b(?:cochera|garaje|garagem)\b/,
      /车库|ガレージ|車庫/,
      /كراج|جراج|موقف/,
    ],
  },
  {
    spaceType: "balcony",
    displayName: "Balcony",
    phrase: "balcony",
    patterns: [
      /\bbalcony\b/,
      /\bbalkon\b/,
      /\bterrace\b/,
      /\bterrasse\b/,
      /\bbalcon\b/,
      /\bterraza\b/,
      /\bterrazzo\b/,
      /阳台|バルコニー|ベランダ/,
      /شرفة|بلكونة|بلكون/,
    ],
  },
  {
    spaceType: "veranda",
    displayName: "Veranda",
    phrase: "veranda",
    patterns: [
      /\bveran?dah?\b/,
      /\bporch\b/,
      /\bpatio\b/,
      /\bsit[\s-]?out\b/,
      /\bvaranda\b/,
    ],
  },
  {
    spaceType: "other",
    displayName: "Utility",
    phrase: "utility",
    patterns: [
      /\butility\b/,
      /\blaundry\b/,
      /\bwash\s*room\b/,
      /\bmud\s*room\b/,
      /\b(?:hwr|hauswirtschaftsraum|waschkuche)\b/,
      /\bbijkeuken\b/,
      /\bbuanderie\b/,
      /\b(?:lavanderia|cuarto\s*de\s*lavado|area\s*de\s*servico)\b/,
      /洗衣房|ランドリー/,
      /غسيل/,
    ],
  },
];

/** CJK and Arabic characters, which the recogniser may separate with spaces. */
const NON_SPACED = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\u0600-\u06ff]/;

/**
 * Lower case, accents folded on Latin letters only (a Japanese voiced mark is a
 * different letter, not an accent), punctuation outside labels dropped, and the
 * spaces the recogniser puts between CJK characters removed.
 */
export function normaliseLabelText(text: string): string {
  const folded = String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .normalize("NFD")
    .replace(/([a-z])[\u0300-\u036f]+/g, "$1")
    .normalize("NFC")
    .replace(/ß/g, "ss")
    // Arabic vowel marks and tatweel are not letters of the word.
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[^\p{L}'.\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Join characters of a script written without spaces, keep spaces elsewhere.
  return folded.replace(
    /(\S)\s+(?=\S)/g,
    (match, previous: string, offset: number) => {
      const next = folded[offset + match.length];
      const cjk = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;
      return cjk.test(previous) && cjk.test(next ?? "") ? previous : match;
    },
  );
}

/** Phrases a plan uses for a space, longest first so the best match wins. */
export function matchLabel(text: string): LabelMatch | null {
  const normalised = normaliseLabelText(text);
  if (normalised.length === 0) return null;
  const haystack = ` ${normalised} `;
  let best: { entry: Entry; length: number } | null = null;
  for (const entry of ENTRIES) {
    for (const pattern of entry.patterns) {
      const hit = haystack.match(pattern);
      if (!hit) continue;
      // A Latin "word" made of one or two letters (dk, ld, wc) only counts when
      // the line has no other room word longer than it, which the longest-match
      // rule below already guarantees.
      const length = hit[0].length * (NON_SPACED.test(hit[0]) ? 3 : 1);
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
