/**
 * Decking boards, joists and fixings.
 *
 * A deck is bought in boards laid across joists. The board count comes from the
 * deck's width divided by the board's cover (its face width plus the gap it
 * leaves), and its length divided by the board length. Joists run the other
 * way, one more than the number of spacings.
 */

export interface DeckingInput {
  deck_length_m: number;
  deck_width_m: number;
  /** Face width of one board, mm. */
  board_width_mm: number;
  /** Gap between boards, mm. Defaults to 5. */
  gap_mm?: number;
  /** Length of the boards as bought, m. Defaults to 4.8. */
  board_length_m?: number;
  /** Joist centres, mm. Defaults to 400. */
  joist_spacing_mm?: number;
  /** Waste, percent. Defaults to 10. */
  waste_pct?: number;
}

export interface DeckingResult {
  deck_area_m2: number;
  cover_mm: number;
  rows: number;
  boards_per_row: number;
  boards: number;
  boards_with_waste: number;
  joists: number;
  joist_length_m: number;
  joist_total_m: number;
  screws: number;
  derivation: string[];
}

export function deckingTakeoff(input: DeckingInput): DeckingResult {
  const { deck_length_m, deck_width_m, board_width_mm } = input;
  if (!(deck_length_m > 0) || !(deck_width_m > 0))
    throw new Error("Deck length and width must be greater than zero.");
  if (!(board_width_mm > 0))
    throw new Error("Board width must be greater than zero.");

  const gap = input.gap_mm ?? 5;
  if (gap < 0) throw new Error("Gap cannot be negative.");
  const boardLength = input.board_length_m ?? 4.8;
  if (!(boardLength > 0)) throw new Error("Board length must be positive.");
  const joistSpacing = input.joist_spacing_mm ?? 400;
  if (!(joistSpacing > 0)) throw new Error("Joist spacing must be positive.");
  const waste = input.waste_pct ?? 10;
  if (waste < 0) throw new Error("Waste cannot be negative.");

  const cover = board_width_mm + gap;
  const rows = Math.ceil((deck_width_m * 1000) / cover);
  const boardsPerRow = Math.ceil(deck_length_m / boardLength);
  const boards = rows * boardsPerRow;
  const withWaste = Math.ceil(boards * (1 + waste / 100) - 1e-9);
  const joists = Math.ceil((deck_length_m * 1000) / joistSpacing) + 1;
  const joistLength = deck_width_m;
  // Two screws wherever a board crosses a joist. Each row crosses every joist
  // once, and each butt joint puts a second board end on a joist, which needs
  // its own pair. Counting every bought board against every joist charged a
  // 5 m deck of 4.8 m boards for twice the screws it can take.
  const fixingsPerRow = joists + (boardsPerRow - 1);
  const screwsNet = rows * fixingsPerRow * 2;
  const screws = Math.ceil(screwsNet * (1 + waste / 100) - 1e-9);

  return {
    deck_area_m2: round(deck_length_m * deck_width_m, 2),
    cover_mm: cover,
    rows,
    boards_per_row: boardsPerRow,
    boards,
    boards_with_waste: withWaste,
    joists,
    joist_length_m: round(joistLength, 2),
    joist_total_m: round(joists * joistLength, 2),
    screws,
    derivation: [
      `Board cover = ${board_width_mm} mm face + ${gap} mm gap = ${cover} mm`,
      `Rows = ceil(${deck_width_m} m / ${cover} mm) = ${rows}`,
      `Boards per row = ceil(${deck_length_m} m / ${boardLength} m) = ${boardsPerRow}`,
      `Boards = ${rows} x ${boardsPerRow} = ${boards}, with ${waste} percent waste = ${withWaste}`,
      `Joists = ceil(${deck_length_m} m / ${joistSpacing} mm) + 1 = ${joists}, each ${round(joistLength, 2)} m long`,
      `Screws = ${rows} rows x (${joists} joists + ${boardsPerRow - 1} butt joints) x 2 = ${screwsNet}, with ${waste} percent waste = ${screws}`,
    ],
  };
}

function round(value: number, dp: number): number {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
}
