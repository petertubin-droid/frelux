/**
 * Seismic detailing engine: ACI 318-19 Chapter 18 (SDC A-F) and
 * EN 1998-1 (EC8) ductility classes DCL/DCM/DCH.
 *
 * Scope: confinement and hoop-spacing requirements for beams, columns and
 * foundation ties, derived from the Seismic Design Category (US) or ductility
 * class (EU). This is a detailing prescriber, not a demand calculator: drift,
 * base shear and R/behaviour-factor analysis stay with the engineer.
 */

export type SeismicDesignCategory = "A" | "B" | "C" | "D" | "E" | "F";
export type AciDetailingLevel = "ordinary" | "intermediate" | "special";
export type Ec8DuctilityClass = "DCL" | "DCM" | "DCH";

export interface BeamDetailingInput {
  /** Longitudinal bar diameter, mm. */
  dbLong: number;
  /** Hoop/stirrup bar diameter, mm. */
  dbHoop: number;
  /** Beam depth, mm. */
  h: number;
  /** Clear span, mm. */
  clearSpan: number;
  /** Longitudinal steel ratio at support, As/(b·d). */
  steelRatio?: number;
}

export interface ColumnDetailingInput {
  dbLong: number;
  dbHoop: number;
  /** Column depth (cross-section dimension), mm. */
  hc: number;
  /** Clear height, mm. */
  clearHeight: number;
}

export interface FoundationTieResult {
  required: boolean;
  clause: string;
  requirement: string;
}

export interface SeismicDetailingResult {
  category: SeismicDesignCategory;
  aciLevel: AciDetailingLevel;
  /**
   * Maximum hoop spacing over the critical region, mm, and its governing
   * ACI 318-19 clause. Beams and columns reported separately.
   */
  beamCriticalRegionMm: number | null;
  beamCriticalLengthMm: number | null;
  beamClause: string;
  columnCriticalRegionMm: number | null;
  columnCriticalLengthMm: number | null;
  columnClause: string;
  foundationTies: FoundationTieResult;
  notes: string[];
}

/** ACI 318-19 Table 1-3 / §18.1: detailing level by SDC. */
export function aciLevelForSdc(sdc: SeismicDesignCategory): AciDetailingLevel {
  if (sdc === "A" || sdc === "B") return "ordinary";
  if (sdc === "C") return "intermediate";
  return "special"; // D, E, F
}

export function sdcFromInputs(params: {
  /** Design spectral response acceleration S_DS = 2/3·S_MS, g (ASCE 7-22 §11.4.5). */
  sds?: number;
  /** Risk category I-IV as 1-4. */
  riskCategory?: number;
}): SeismicDesignCategory {
  const sds = params.sds ?? 0;
  const rc = params.riskCategory ?? 2;
  // ASCE 7-22 Table 11.6-1: Risk Categories I, II and III share a column;
  // only Risk Category IV moves up a category.
  if (sds < 0.167) return "A";
  if (sds < 0.33) return rc <= 3 ? "B" : "C";
  if (sds < 0.5) return rc <= 3 ? "C" : "D";
  return "D"; // 0.50+ -> D (E/F additionally require S1 checks beyond scope)
}

/**
 * Beam and column detailing per ACI 318-19 Ch. 18 by SDC.
 * Returns spacing in mm together with the governing clause.
 */
export function seismicDetailingAci(
  sdc: SeismicDesignCategory,
  beam: BeamDetailingInput | null,
  column: ColumnDetailingInput | null,
): SeismicDetailingResult {
  const level = aciLevelForSdc(sdc);
  const notes: string[] = [];
  let beamSpacing: number | null = null;
  let beamLength: number | null = null;
  let beamClause = "";
  let colSpacing: number | null = null;
  let colLength: number | null = null;
  let colClause = "";

  if (beam) {
    if (!(beam.dbLong > 0) || !(beam.dbHoop > 0) || !(beam.h > 0))
      throw new Error("Beam detailing needs positive dbLong, dbHoop and h.");
    switch (level) {
      case "ordinary":
        // Non-seismic stirrups: ACI 318-19 Table 9.7.6.2.2, lesser of d/2 and
        // 24 in (600 mm) where Vs <= 4√f'c·bw·d. This used the column tie rule
        // (16db, 48 dbHoop, h) under a §9.7.5.1 torsion clause and allowed
        // 320 mm in a 500 mm beam, above the 250 mm d/2 limit. d is taken as
        // h, as elsewhere in this module; verify with the actual d.
        beamSpacing = Math.min(beam.h / 2, 600);
        beamLength = 0;
        beamClause =
          "ACI 318-19 Table 9.7.6.2.2 (ordinary beam stirrups: d/2 ≤ 600 mm, d taken as h; halve where Vs > 4√f'c·bw·d)";
        break;
      case "intermediate":
        // §18.4.2.4: hoops over 2h from the face each end, spacing <= the
        // smallest of d/4, 8db, 24 dbHoop and 12 in (300 mm). The special
        // frame limits (6db, 6 in) were applied here before. Effective depth
        // d is not supplied to this module, so h/4 stands in; verify with d.
        beamSpacing = Math.min(
          beam.h / 4,
          8 * beam.dbLong,
          24 * beam.dbHoop,
          300,
        );
        beamLength = 2 * beam.h;
        beamClause =
          "ACI 318-19 §18.4.2.4 (intermediate moment frame beam; d/4 taken as h/4)";
        break;
      case "special":
        // §18.6.4.1 / §18.6.4.4: hoops within 2h from each face, spacing <=
        // the least of d/4, 6 in (152 mm) and 6db (Grade 60); d taken as h.
        beamSpacing = Math.min(beam.h / 4, 6 * beam.dbLong, 152);
        // lc = 2h from each column face. Capping it at clearSpan / 4 cut
        // the confined length short of the code on spans under 8h; on
        // spans under 4h the two zones meet and the whole beam is confined.
        beamLength =
          beam.clearSpan > 0
            ? Math.min(2 * beam.h, beam.clearSpan / 2)
            : 2 * beam.h;
        beamClause =
          "ACI 318-19 §18.6.4.1/§18.6.4.4 (special moment frame beam, critical region 2h)";
        break;
    }
  } else {
    notes.push("No beam section supplied: beam detailing not evaluated.");
  }

  if (column) {
    if (!(column.dbLong > 0) || !(column.dbHoop > 0) || !(column.hc > 0))
      throw new Error("Column detailing needs positive dbLong, dbHoop and hc.");
    switch (level) {
      case "ordinary":
        colSpacing = Math.min(
          16 * column.dbLong,
          48 * column.dbHoop,
          column.hc,
        );
        colLength = 0;
        colClause = "ACI 318-19 §25.7.2.1(b) (ordinary column ties)";
        break;
      case "intermediate":
        // §18.4.3.3 (Grade 60 / 420 bars): so <= the least of 8db of the
        // smallest longitudinal bar, 8 in (200 mm) and half the smallest
        // column dimension. The 318-14 limits (24 dbHoop, 12 in / 300 mm) were
        // used before, allowing 256 mm with 32 mm bars against 200 mm.
        colSpacing = Math.min(8 * column.dbLong, 200, column.hc / 2);
        // §18.4.3.3: lo is the largest of the clear height / 6, the largest
        // cross-section dimension and 450 mm.
        colLength = Math.max(
          column.hc,
          450,
          Math.floor(column.clearHeight / 6),
        );
        colClause = "ACI 318-19 §18.4.3.3 (intermediate moment frame column)";
        break;
      case "special":
        // §18.7.5.3: over lo from joint face, spacing <= min(ho/4, 6db, 100mm)
        colSpacing = Math.min(column.hc / 4, 6 * column.dbLong, 100);
        colLength = Math.max(
          column.hc,
          450,
          Math.floor(column.clearHeight / 6),
        );
        colClause =
          "ACI 318-19 §18.7.5.2/18.7.5.3 (special moment frame column, confinement zone lo)";
        break;
    }
  } else {
    notes.push("No column section supplied: column detailing not evaluated.");
  }

  const foundationTies: FoundationTieResult =
    level === "special"
      ? {
          required: true,
          clause: "ACI 318-19 §18.13 / ASCE 7-22 §12.13.8.5",
          requirement:
            "Individual spread footings supporting columns of seismic force-resisting systems in SDC D/E/F must be interconnected by ties capable of carrying 10% of the larger column axial force in tension and compression.",
        }
      : level === "intermediate"
        ? {
            required: true,
            clause: "ASCE 7-22 §12.13.8.4 (SDC C)",
            requirement:
              "Footing ties interconnecting spread footings are required in SDC C for structures with column axial forces > 20% Agfc; tie force 10% of the larger column axial load.",
          }
        : {
            required: false,
            clause: "ASCE 7-22 §12.13.8 (SDC A/B)",
            requirement:
              "No mandatory footing interconnection for SDC A/B; follow ordinary detailing.",
          };

  return {
    category: sdc,
    aciLevel: level,
    beamCriticalRegionMm: beamSpacing,
    beamCriticalLengthMm: beamLength,
    beamClause,
    columnCriticalRegionMm: colSpacing,
    columnCriticalLengthMm: colLength,
    columnClause: colClause,
    foundationTies,
    notes,
  };
}

// ── EN 1998-1 (EC8) ──

export interface Ec8DetailingResult {
  ductilityClass: Ec8DuctilityClass;
  /** Critical region length for beams, mm. */
  beamCriticalRegionLengthMm: number | null;
  /** Critical region length for columns, mm. */
  columnCriticalRegionLengthMm: number | null;
  clause: string;
  notes: string[];
}

/**
 * EC8 critical-region lengths (EN 1998-1:2004).
 * Beams: lcr = hw (DCM, §5.4.3.1.2(1)); lcr = 1.5·hw (DCH, §5.5.3.1.3(1)).
 * Columns: lcr = max(hc, lcl/6, 450 mm) (DCM, §5.4.3.2.2(4), eq. 5.14);
 * lcr = max(1.5·hc, lcl/6, 600 mm) (DCH, §5.5.3.2.2(4), eq. 5.30), where lcl
 * is the column's own clear length. If lcl/hc < 3 the whole column is a
 * critical region (§5.4.3.2.2(5)P).
 */
export function ec8CriticalRegions(
  ductilityClass: Ec8DuctilityClass,
  beamDepthMm: number | null,
  columnDepthMm: number | null,
  columnClearHeightMm: number | null,
): Ec8DetailingResult {
  const notes: string[] = [];
  let beamLcr: number | null = null;
  let colLcr: number | null = null;

  if (ductilityClass === "DCL") {
    notes.push(
      "DCL (low ductility): EN 1998-1 permits design for strength only; no specific detailing rules in §5 (only EC2 detailing applies). Recommended only for low-seismicity sites.",
    );
  } else {
    const dch = ductilityClass === "DCH";
    if (beamDepthMm && beamDepthMm > 0) {
      beamLcr = dch ? 1.5 * beamDepthMm : beamDepthMm;
    } else {
      notes.push("No beam depth supplied: beam critical region not evaluated.");
    }
    if (columnDepthMm && columnDepthMm > 0) {
      if (!(columnClearHeightMm && columnClearHeightMm > 0)) {
        throw new Error("Column clear height must be positive (mm).");
      }
      if (columnClearHeightMm / columnDepthMm < 3) {
        colLcr = columnClearHeightMm;
        notes.push(
          "Column clear height is under 3 × its depth: the whole column is a critical region (EN 1998-1 §5.4.3.2.2(5)P).",
        );
      } else {
        colLcr = dch
          ? Math.max(1.5 * columnDepthMm, columnClearHeightMm / 6, 600)
          : Math.max(columnDepthMm, columnClearHeightMm / 6, 450);
      }
    } else {
      notes.push(
        "No column depth supplied: column critical region not evaluated.",
      );
    }
  }

  return {
    ductilityClass,
    beamCriticalRegionLengthMm: beamLcr,
    columnCriticalRegionLengthMm: colLcr,
    clause:
      ductilityClass === "DCM"
        ? "EN 1998-1:2004 §5.4.3.1.2(1) (DCM beams), §5.4.3.2.2(4) (DCM columns)"
        : ductilityClass === "DCH"
          ? "EN 1998-1:2004 §5.5.3.1.3(1) (DCH beams), §5.5.3.2.2(4) (DCH columns)"
          : "EN 1998-1:2004 §5.3 (DCL)",
    notes,
  };
}
