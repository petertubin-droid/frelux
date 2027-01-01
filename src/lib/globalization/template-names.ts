/**
 * What a market calls a template.
 *
 * A US visitor opening /market/us/templates/single-wall-screeding/ is being told
 * that American walls are screeded, which they are not: the work is drywall,
 * joint compound and paper tape over gypsum board, measured in square feet.
 * Calling it screeding costs the click and, worse, describes a method the
 * quantities do not follow.
 *
 * The URL must not move. These pages are indexed, cross-linked by hreflang and
 * may already be shared, so the slug stays and only the words change: the title,
 * the description and the visible name. Markets whose method genuinely is
 * screeding or POP keep their own words, because the same page is served to
 * Lagos, Nairobi and Houston.
 *
 * The note that accompanies a renamed template is not decoration. Renaming a
 * Nigerian plaster-of-Paris ceiling to a drywall ceiling without saying so would
 * imply the material list changed with the name; the note says what the US trade
 * actually buys and that the template's own quantities still follow the method
 * stored with it.
 */

export interface MarketTemplateCopy {
  /** The name to display in this market. */
  name: string;
  /** The description to display in this market. */
  description: string;
  /** A method note, when the market's practice differs from the template's. */
  note: string | null;
}

/** Slugs whose trade name differs by market, with the words each market uses. */
const MARKET_TERMS: Array<{
  /** Matches the slug, so the mapping is keyed on the stable identifier. */
  slug: RegExp;
  /** Matches the words to replace in the name and description. */
  words: RegExp;
  /**
   * A longer phrase to replace first, where the bare word would double a noun
   * already in the name: "POP Ceiling" must not become "Drywall Ceiling Ceiling".
   */
  phrase?: RegExp;
  /** Replacement per market. Markets absent here keep the original wording. */
  byMarket: Record<string, { term: string; note: string }>;
}> = [
  {
    // Wall screeding only (slugs say "screeding"). A floor screed
    // ("balcony-screed", "bathroom-floor-screed", "large-hall-screed") is a
    // sand-cement floor topping in every market, so it keeps its name: calling
    // a balcony floor "Drywall Skim Coat" describes different work entirely.
    slug: /screeding/,
    words: /screeding|screed(?:ing)?/gi,
    byMarket: {
      US: {
        term: "Drywall Skim Coat",
        note: "In the US this work is drywall finishing: joint compound and paper tape over gypsum board, measured in square feet. The quantities below follow the method stored with this template.",
      },
      CA: {
        term: "Drywall Skim Coat",
        note: "In Canada this work is drywall finishing: joint compound and paper tape over gypsum board. The quantities below follow the method stored with this template.",
      },
      GB: {
        term: "Wall Skimming",
        note: "In the UK this work is skimming: a thin plaster coat over the wall. The quantities below follow the method stored with this template.",
      },
    },
  },
  {
    slug: /(^|-)pop(-|$)|pop-ceiling/,
    words: /\bPOP\b/g,
    phrase: /\bPOP\s+Ceiling/gi,
    byMarket: {
      US: {
        term: "Drywall Ceiling",
        note: "In the US a ceiling like this is gypsum board screwed to framing, taped and finished, or a suspended grid with acoustic tiles. The quantities below follow the method stored with this template.",
      },
      CA: {
        term: "Drywall Ceiling",
        note: "In Canada a ceiling like this is gypsum board, taped and finished. The quantities below follow the method stored with this template.",
      },
    },
  },
  {
    slug: /block|masonry/,
    words: /blockwork|block wall|sandcrete blockwork/gi,
    byMarket: {
      US: {
        term: "CMU Blockwork",
        note: "In the US these units are concrete masonry units, laid in running bond with mortar and reinforced where the design requires it.",
      },
    },
  },
];

const US_CEILING_WORDS = /\bPOP\b/g;

/**
 * The name, description and method note for a template in a market.
 *
 * Returns the template's own copy untouched when the market has no distinct
 * trade name, which is the common case and the safe default: a guess at local
 * vocabulary is worse than plain English.
 */
export function marketTemplateCopy(
  template: { name: string; slug?: string | null; description?: string | null },
  marketCode: string | null | undefined,
): MarketTemplateCopy {
  const code = (marketCode ?? "").toUpperCase();
  const slug = template.slug ?? "";
  const original: MarketTemplateCopy = {
    name: template.name,
    description: template.description ?? "",
    note: null,
  };
  if (!code) return original;

  for (const entry of MARKET_TERMS) {
    const local = entry.byMarket[code];
    if (!local) continue;
    if (!entry.slug.test(slug)) continue;
    // Replace the longer phrase first where one is declared, then the bare word.
    // The phrase maps to the same term, so "POP Ceiling" reads "Drywall Ceiling"
    // and a stray "POP" elsewhere reads "Drywall".
    const rewrite = (text: string) =>
      (entry.phrase ? text.replace(entry.phrase, local.term) : text).replace(
        entry.words,
        entry.phrase ? local.term.replace(/\s+Ceiling$/i, "") : local.term,
      );
    return {
      name: rewrite(template.name),
      description: rewrite(template.description ?? ""),
      note: local.note,
    };
  }
  return original;
}

/** The trade names a market's template hub should advertise, in order. */
export function marketTemplateTradeNames(
  marketCode: string | null | undefined,
): string[] {
  const code = (marketCode ?? "").toUpperCase();
  if (code === "US" || code === "CA") {
    return ["paint", "drywall skim coat", "drywall ceiling", "tile"];
  }
  return ["paint", "screeding", "POP ceiling", "tile"];
}

/** True when the market's ceiling trade is drywall rather than POP. */
export function usesDrywallCeiling(marketCode: string | null | undefined) {
  const code = (marketCode ?? "").toUpperCase();
  return code === "US" || code === "CA";
}

export { US_CEILING_WORDS };
