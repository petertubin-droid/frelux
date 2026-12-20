/**
 * Cladding sheets for a wall.
 *
 * Sheets are counted, not estimated: the wall is divided by the cover width
 * (the sheet width less its side lap). The first sheet in a vertical run covers
 * its full length, and each sheet above it covers its length less the end lap. Waste is applied last and rounded up, because
 * a sheet is bought whole.
 */

export interface CladdingInput {
  wall_length_m: number;
  wall_height_m: number;
  /** Cover width of one sheet after its side lap, mm. */
  cover_width_mm: number;
  /** Sheet length as bought, mm. */
  sheet_length_mm: number;
  /** End lap between sheets in a vertical run, mm. Defaults to 150. */
  end_lap_mm?: number;
  /** Waste, percent. Defaults to 10. */
  waste_pct?: number;
}

export interface CladdingResult {
  wall_area_m2: number;
  sheets_across: number;
  rows: number;
  sheets: number;
  sheets_with_waste: number;
  effective_length_mm: number;
  derivation: string[];
}

export function claddingSheets(input: CladdingInput): CladdingResult {
  const { wall_length_m, wall_height_m, cover_width_mm, sheet_length_mm } =
    input;
  if (!(wall_length_m > 0) || !(wall_height_m > 0))
    throw new Error("Wall length and height must be greater than zero.");
  if (!(cover_width_mm > 0))
    throw new Error("Cover width must be greater than zero.");
  if (!(sheet_length_mm > 0))
    throw new Error("Sheet length must be greater than zero.");

  const endLap = input.end_lap_mm ?? 150;
  if (endLap < 0 || endLap >= sheet_length_mm)
    throw new Error("End lap must be zero or more and shorter than the sheet.");

  const waste = input.waste_pct ?? 10;
  if (waste < 0) throw new Error("Waste cannot be negative.");

  const effective = sheet_length_mm - endLap;
  // Tolerance for binary floating point: 16.1 m is 16100.000000000002 mm,
  // which over a 1150 mm cover came out as 15 sheets instead of 14.
  const sheetsAcross = Math.ceil(
    (wall_length_m * 1000) / cover_width_mm - 1e-9,
  );
  // The first sheet covers its full length; only each sheet added above it
  // loses the end lap. Dividing the whole height by the lapped length gave a
  // 3 m wall in 3 m sheets two rows, doubling the order for a wall that needs
  // no end lap at all.
  const heightMm = wall_height_m * 1000;
  const rows =
    heightMm <= sheet_length_mm + 1e-6
      ? 1
      : 1 + Math.ceil((heightMm - sheet_length_mm) / effective - 1e-9);
  const sheets = sheetsAcross * rows;
  const withWaste = Math.ceil(sheets * (1 + waste / 100) - 1e-9);

  return {
    wall_area_m2: round(wall_length_m * wall_height_m, 2),
    sheets_across: sheetsAcross,
    rows,
    sheets,
    sheets_with_waste: withWaste,
    effective_length_mm: effective,
    derivation: [
      `Sheets across = ceil(${wall_length_m} m / ${cover_width_mm} mm) = ${sheetsAcross}`,
      rows === 1
        ? `Rows = 1, because one ${sheet_length_mm} mm sheet covers the ${wall_height_m} m height without an end lap`
        : `Rows = 1 + ceil((${wall_height_m} m - ${sheet_length_mm} mm) / (${sheet_length_mm} - ${endLap}) mm) = ${rows}`,
      `Sheets = ${sheetsAcross} x ${rows} = ${sheets}`,
      `With ${waste} percent waste = ceil(${sheets} x ${round(1 + waste / 100, 2)}) = ${withWaste}`,
    ],
  };
}

function round(value: number, dp: number): number {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
}
