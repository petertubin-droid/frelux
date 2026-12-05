/**
 * Drywall, framing and ceiling SKUs, mapped per market.
 *
 * One takeoff feeds every country: the engine returns engineering quantities
 * (sheets, pieces, kilograms, screws, metres) and this layer turns them into
 * the packs a buyer actually orders where they are building. A US order asks
 * for 4 ft x 8 ft sheets and a 4.5 gal pail; a UK order asks for 2400 x 1200 mm
 * boards and a 20 kg bag; China asks for a 20 kg bag too, but the framing
 * lengths differ. Nothing here invents a price: a SKU with no recorded price
 * comes back `price: null` and the caller shows "Rate pending", never zero.
 */
import type { DrywallCalculationResult } from "./drywall-standalone-engine";

/** Roles a drywall takeoff can ask a market's price book for. */
export const DRYWALL_SKU_ROLES = [
  "gypsum-board",
  "metal-stud",
  "metal-track",
  "furring-channel",
  "drywall-screw",
  "joint-compound",
  "joint-tape",
] as const;

export type DrywallSkuRole = (typeof DRYWALL_SKU_ROLES)[number];

export type DrywallSkuKey =
  "board" | "stud" | "track" | "channel" | "screw" | "compound" | "tape";

export interface DrywallSkuProfile {
  marketCode: string;
  system: "imperial" | "metric";
  board: { unitLabel: string };
  stud: { stockLengthM: number; unitLabel: string };
  track: { stockLengthM: number; unitLabel: string };
  channel: { stockLengthM: number; unitLabel: string };
  /** How many screws one box carries. */
  screw: { perPack: number; unitLabel: string };
  /** How many kilograms one pail or bag carries. */
  compound: { perPackKg: number; unitLabel: string };
  tape: { rollLengthM: number; unitLabel: string };
}

const FEET = 0.3048;

function imperialStudProfile(
  marketCode: string,
  studFeet: number,
  trackFeet: number,
  compoundKg: number,
): DrywallSkuProfile {
  return {
    marketCode,
    system: "imperial",
    board: { unitLabel: "4 ft x 8 ft sheet" },
    stud: {
      stockLengthM: Number((studFeet * FEET).toFixed(2)),
      unitLabel: `${studFeet} ft steel stud`,
    },
    track: {
      stockLengthM: Number((trackFeet * FEET).toFixed(2)),
      unitLabel: `${trackFeet} ft U-track`,
    },
    channel: {
      stockLengthM: Number((trackFeet * FEET).toFixed(2)),
      unitLabel: `${trackFeet} ft furring channel`,
    },
    screw: { perPack: 1000, unitLabel: "1,000-count box" },
    compound: { perPackKg: compoundKg, unitLabel: "4.5 gal pail" },
    tape: { rollLengthM: 152, unitLabel: "500 ft roll" },
  };
}

function metricProfile(
  marketCode: string,
  studLengthM: number,
  channelLengthM: number,
  compoundKg: number,
  compoundLabel: string,
  screwPack: number,
  screwLabel: string,
): DrywallSkuProfile {
  return {
    marketCode,
    system: "metric",
    board: { unitLabel: "2400 x 1200 mm board" },
    stud: {
      stockLengthM: studLengthM,
      unitLabel: `${studLengthM * 1000} mm C-stud`,
    },
    track: {
      stockLengthM: studLengthM,
      unitLabel: `${studLengthM * 1000} mm U-track`,
    },
    channel: {
      stockLengthM: channelLengthM,
      unitLabel: `${channelLengthM * 1000} mm furring channel`,
    },
    screw: { perPack: screwPack, unitLabel: screwLabel },
    compound: { perPackKg: compoundKg, unitLabel: compoundLabel },
    tape: { rollLengthM: 150, unitLabel: "150 m roll" },
  };
}

/**
 * The pack each market sells. Sizes are the ones the trade buys in that
 * country, not a conversion of another country's pack: a US pail is 4.5 gal of
 * ready-mix, a UK or Chinese pail is a 20 kg bag of powder, and the framing
 * lengths follow the local stock.
 */
export const DRYWALL_SKU_PROFILES: Record<string, DrywallSkuProfile> = {
  US: imperialStudProfile("US", 10, 10, 25),
  CA: imperialStudProfile("CA", 10, 12, 25),
  GB: metricProfile("GB", 3, 3.6, 20, "20 kg bag", 1000, "1,000-piece box"),
  MX: metricProfile("MX", 3.05, 3.05, 20, "20 kg bag", 1000, "1,000-piece box"),
  AE: metricProfile("AE", 3, 3.6, 20, "20 kg pail", 1000, "1,000-piece box"),
  CN: metricProfile("CN", 3, 3, 20, "20 kg bag", 1000, "1,000-piece box"),
  NG: metricProfile("NG", 3, 3, 20, "20 kg bag", 1000, "1,000-piece box"),
};

const GENERIC_PROFILE = metricProfile(
  "GENERIC",
  3,
  3,
  20,
  "20 kg bag",
  1000,
  "1,000-piece box",
);

export function drywallSkuProfile(marketCode: string): DrywallSkuProfile {
  return (
    DRYWALL_SKU_PROFILES[(marketCode || "").toUpperCase()] ?? GENERIC_PROFILE
  );
}

/** What a price lookup returns. A market with no recorded row returns null. */
export interface DrywallSkuPrice {
  price: number;
  currency: string;
}

export type DrywallSkuLookup = (
  role: DrywallSkuRole,
) => DrywallSkuPrice | null | undefined;

export interface DrywallSkuLine {
  key: DrywallSkuKey;
  role: DrywallSkuRole;
  /** What to buy, in the market's own pack: "3 x 4 ft x 8 ft sheet". */
  label: string;
  /** Raw engineering quantity the pack count came from. */
  baseQuantity: number;
  baseUnit: string;
  /** Packs to order. */
  packs: number;
  packLabel: string;
  /** Unit price for one pack, or null when the market has no recorded price. */
  price: number | null;
  lineTotal: number | null;
  currency: string | null;
  status: "priced" | "pending";
}

export interface DrywallSkuSummary {
  lines: DrywallSkuLine[];
  /** Sum of the priced lines only. Null when nothing at all is priced. */
  pricedTotal: number | null;
  currency: string | null;
  pending: DrywallSkuLine[];
}

function line(
  key: DrywallSkuKey,
  role: DrywallSkuRole,
  baseQuantity: number,
  baseUnit: string,
  packs: number,
  packLabel: string,
  price: DrywallSkuPrice | null | undefined,
): DrywallSkuLine {
  const unitPrice =
    price && Number.isFinite(price.price) && price.price > 0
      ? price.price
      : null;
  return {
    key,
    role,
    label: `${packs} x ${packLabel}`,
    baseQuantity,
    baseUnit,
    packs,
    packLabel,
    price: unitPrice,
    lineTotal:
      unitPrice === null ? null : Number((unitPrice * packs).toFixed(2)),
    currency: unitPrice === null ? null : (price?.currency ?? null),
    status: unitPrice === null ? "pending" : "priced",
  };
}

/**
 * Turn one takeoff into the order lines for a market.
 *
 * A missing price never becomes a zero: the line is returned with
 * `status: "pending"` so the caller can say "Rate pending" and keep the total
 * honest about what it excludes.
 */
export function buildDrywallSkuLines(
  result: DrywallCalculationResult,
  marketCode: string,
  lookup?: DrywallSkuLookup,
): DrywallSkuLine[] {
  const profile = drywallSkuProfile(marketCode);
  const priceOf = (role: DrywallSkuRole) => (lookup ? lookup(role) : null);

  const lines: DrywallSkuLine[] = [
    line(
      "board",
      "gypsum-board",
      result.boardSheets,
      "sheets",
      result.boardSheets,
      profile.board.unitLabel,
      priceOf("gypsum-board"),
    ),
    line(
      "stud",
      "metal-stud",
      result.studCount,
      "pieces",
      result.studCount,
      profile.stud.unitLabel,
      priceOf("metal-stud"),
    ),
    line(
      "track",
      "metal-track",
      result.trackLinearMeters,
      "m",
      result.trackStockPieces,
      profile.track.unitLabel,
      priceOf("metal-track"),
    ),
  ];

  if (result.ceilingChannelPieces > 0) {
    lines.push(
      line(
        "channel",
        "furring-channel",
        result.ceilingChannelLinearMeters,
        "m",
        result.ceilingChannelPieces,
        profile.channel.unitLabel,
        priceOf("furring-channel"),
      ),
    );
  }

  lines.push(
    line(
      "screw",
      "drywall-screw",
      result.drywallScrews,
      "screws",
      Math.ceil(result.drywallScrews / profile.screw.perPack),
      profile.screw.unitLabel,
      priceOf("drywall-screw"),
    ),
    line(
      "compound",
      "joint-compound",
      result.jointCompoundKg,
      "kg",
      Math.ceil(result.jointCompoundKg / profile.compound.perPackKg),
      profile.compound.unitLabel,
      priceOf("joint-compound"),
    ),
    line(
      "tape",
      "joint-tape",
      result.jointTapeLinearMeters,
      "m",
      Math.ceil(result.jointTapeLinearMeters / profile.tape.rollLengthM),
      profile.tape.unitLabel,
      priceOf("joint-tape"),
    ),
  );

  return lines;
}

/** The total of what is priced, plus the lines that are not. */
export function summariseDrywallSku(
  lines: DrywallSkuLine[],
): DrywallSkuSummary {
  const priced = lines.filter((l) => l.lineTotal !== null);
  const pending = lines.filter((l) => l.lineTotal === null);
  const currency = priced[0]?.currency ?? null;
  return {
    lines,
    pricedTotal:
      priced.length === 0
        ? null
        : Number(
            priced.reduce((sum, l) => sum + (l.lineTotal ?? 0), 0).toFixed(2),
          ),
    currency,
    pending,
  };
}

/** The sentence that sits under the table, so a total never reads as complete. */
export function drywallSkuNote(summary: DrywallSkuSummary): string {
  if (summary.lines.length === 0) return "";
  if (summary.pending.length === 0) {
    return "Every line is priced from this market's recorded material prices.";
  }
  const names = summary.pending.map((l) => l.packLabel).join(", ");
  const priced =
    summary.pricedTotal === null
      ? "No line is priced yet"
      : "The total covers only the priced lines";
  return `${priced}; ${summary.pending.length} rate${
    summary.pending.length === 1 ? "" : "s"
  } pending (${names}). Add the local price to include ${
    summary.pending.length === 1 ? "it" : "them"
  }.`;
}
