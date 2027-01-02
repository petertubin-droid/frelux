/**
 * The plan OCR engine: a photograph of a drawing becomes a board in the studio.
 *
 * `readDrawing` is the whole path in one call — recognise, interpret, build —
 * and each step is exported so a screen can show the intermediate result and a
 * test can stop where it likes. The recogniser is a parameter, which is what
 * lets the pipeline be tested end to end without a browser.
 */

import { buildDocumentFromOcr, type OcrBuildResult } from "./build";
import { interpretPage } from "./parse";
import type {
  OcrInterpretation,
  OcrPage,
  TextRecognizer,
  UnitSystem,
} from "./types";

export { buildDocumentFromOcr, describeDrafts, formatAreaFor } from "./build";
export {
  interpretPage,
  groupLines,
  findDimensionPairs,
  findLabels,
} from "./parse";
export { matchLabel, knownLabelPhrases, normaliseLabelText } from "./labels";
export {
  parseLength,
  parseOpeningLength,
  findArea,
  normaliseDigits,
  formatLengthFor,
  MIN_PLAUSIBLE_M,
  MAX_PLAUSIBLE_M,
  JO_M2,
} from "./units";
export {
  createTesseractRecognizer,
  unavailableRecognizer,
  OCR_LANGUAGES,
  DRAWING_LANGUAGES,
  drawingLanguageForMarket,
  isDrawingLanguage,
  type DrawingLanguage,
} from "./recognizer";
export type * from "./types";

export interface ReadDrawingOptions {
  system?: UnitSystem;
  name?: string;
  marketCode?: string;
  recogniser?: TextRecognizer;
}

export interface ReadDrawingResult {
  page: OcrPage;
  interpretation: OcrInterpretation;
  build: OcrBuildResult;
  /** Everything the reader should check before trusting the board. */
  review: {
    confidence: number;
    roomsFound: number;
    unresolvedLabels: string[];
    unnamedDimensions: string[];
    rejectedText: string[];
    enlarged: string[];
    capped: string[];
    longSpan: string[];
    suspectDecimal: string[];
    areaOnlyRooms: string[];
    duplicateDimensions: string[];
    faintDimensions: string[];
    unsizedOpenings: string[];
    floorAreaM2: number;
  };
}

/**
 * Read a drawing image into a Plan Studio board.
 *
 * Throws when the recogniser fails, because "no rooms" and "OCR broke" are
 * different answers and the screen must be able to say which happened. A page
 * that recognises text but no dimensions returns an empty board with the
 * unresolved labels listed, which is an honest result, not a failure.
 */
export async function readDrawing(
  image: Blob,
  options: ReadDrawingOptions = {},
): Promise<ReadDrawingResult> {
  const recogniser = options.recogniser;
  if (!recogniser)
    throw new Error("A recogniser is required to read a drawing");
  const page = await recogniser.recognise(image);
  const interpretation = interpretPage(page, options.system ?? "metric");
  const build = buildDocumentFromOcr(interpretation, {
    system: options.system,
    name: options.name,
    marketCode: options.marketCode,
  });
  return {
    page,
    interpretation,
    build,
    review: {
      confidence: Math.round(interpretation.confidence),
      roomsFound: build.document.rooms.length,
      unresolvedLabels: interpretation.unresolvedLabels,
      unnamedDimensions: interpretation.unnamedDimensions,
      rejectedText: interpretation.rejectedText,
      enlarged: build.enlarged,
      capped: build.capped,
      longSpan: build.longSpan,
      suspectDecimal: build.suspectDecimal,
      areaOnlyRooms: interpretation.areaOnlyRooms,
      duplicateDimensions: interpretation.duplicateDimensions,
      faintDimensions: interpretation.faintDimensions,
      unsizedOpenings: interpretation.unsizedOpenings,
      floorAreaM2: build.floorAreaM2,
    },
  };
}
