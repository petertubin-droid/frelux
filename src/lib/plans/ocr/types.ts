/**
 * The shapes the plan OCR engine works in.
 *
 * The engine is split in two on purpose: a recogniser turns pixels into words,
 * and everything after that is arithmetic on those words. The recogniser is the
 * only part that needs a browser and a 15 MB language model; the arithmetic is
 * pure, so it is tested against hundreds of real dimension strings without a
 * network or a headless browser anywhere near CI.
 */

/** One recognised word, with the box it was found in, in image pixels. */
export interface OcrWord {
  text: string;
  /** 0-100 as the recogniser reports it. */
  confidence: number;
  bbox: { x: number; y: number; w: number; h: number };
}

/** A recognised page. The boxes are what let a dimension be matched to a room. */
export interface OcrPage {
  words: OcrWord[];
  widthPx: number;
  heightPx: number;
  /** Mean word confidence, 0-100. */
  confidence: number;
}

/**
 * What the engine needs from a recogniser. Tesseract implements it in
 * `recognizer.ts`; a test supplies its own, so the pipeline can be exercised
 * without downloading a model.
 */
export interface TextRecognizer {
  recognise(image: Blob): Promise<OcrPage>;
}

/** Which measuring system the drawing is likely to be dimensioned in. */
export type UnitSystem = "metric" | "imperial";

/** A length read off the drawing, with the text it came from kept for review. */
export interface ParsedLength {
  metres: number;
  /** The unit the text carried, or the one the bare-number rule inferred. */
  unit: "mm" | "cm" | "m" | "ft" | "in";
  raw: string;
  /** True when the text named no unit and the rule supplied one. */
  inferred: boolean;
}

/**
 * A "3600 x 4200" pair found on the drawing. The first number is the dimension
 * written first, which on a plan is the one across the drawing; naming them by
 * position rather than by "length and width" keeps the board's x and y honest.
 */
export interface ParsedDimensionPair {
  across: ParsedLength;
  down: ParsedLength;
  raw: string;
  /** Centre of the pair on the page, in pixels. */
  centre: { x: number; y: number };
  confidence: number;
}

/** A room label found on the drawing, with where it sits. */
export interface ParsedLabel {
  /** The words as recognised, e.g. "master bed room". */
  text: string;
  /** The catalogue space type the label means. */
  spaceType: string;
  /** The label in the site's own words, e.g. "Bedroom". */
  displayName: string;
  centre: { x: number; y: number };
  confidence: number;
}

/** A room the engine believes it has read, before it is placed on a board. */
export interface OcrRoomDraft {
  name: string;
  spaceType: string;
  lengthM: number;
  widthM: number;
  /** Mean of the label and dimension confidences. */
  confidence: number;
  /** The dimension text this room was built from. */
  raw: string;
  /** Doors the drawing marked in this room, when it marked any. */
  doors?: number;
  /** Windows the drawing marked in this room, when it marked any. */
  windows?: number;
  /** True when the counts came from the drawing rather than the board's default. */
  openingsRead?: boolean;
  /** Each opening the drawing marked in this room, with the size it stated or the market default. */
  openings?: OcrOpeningDraft[];
  /** True when the drawing gave only an area, so the room is drawn square for the reader to reshape. */
  areaOnly?: boolean;
  /** How a figure with no unit was read, e.g. "millimetres (no unit written)". */
  unitNote?: string;
  /** Where the size sat on the page, so an opening mark can find its room. */
  anchor?: { x: number; y: number };
}

/** One door or window read off the drawing and given to a room. */
export interface OcrOpeningDraft {
  code: string;
  category: "window" | "internal_door" | "entrance_door";
  widthMm: number;
  heightMm: number;
  /** True when the drawing named the opening but not its size. */
  sizedByDefault: boolean;
}

/** What reading one drawing produced, including what it could not resolve. */
export interface OcrInterpretation {
  rooms: OcrRoomDraft[];
  /** Labels found with no dimension near enough to trust. */
  unresolvedLabels: string[];
  /** Dimension pairs found with no label near enough to name them. */
  unnamedDimensions: string[];
  /** Words that looked like a dimension but could not be read as one. */
  rejectedText: string[];
  /** Opening codes the drawing named without stating a size. */
  unsizedOpenings: string[];
  /** Rooms the drawing sized by area only, drawn square for the reader to reshape. */
  areaOnlyRooms: string[];
  /** Second readings of a size already read, e.g. the feet beside the metres. */
  duplicateDimensions: string[];
  /** Sizes read too faintly to trust: reported, never added as a room. */
  faintDimensions: string[];
  /** Mean confidence of the rooms that were built, 0-100; the page's when none were. */
  confidence: number;
}
