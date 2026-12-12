import { ceilCount } from "@/lib/engineering/rounding";
/** Preliminary gravity drainage material takeoff. Not a hydraulic or code-compliance design. */
export interface DrainageRun {
  lengthM: number;
  pipeDiameterMm: number;
  fallMmPerM: number;
  pipeStockLengthM?: number;
}
export interface DrainageCalculationInput {
  marketCode: string;
  runs?: DrainageRun[];
  inspectionChambers?: number;
  chambersPerConnection?: number;
  beddingDepthM?: number;
  beddingWidthFactor?: number;
  beddingWastePercent?: number;
  trenchWidthM?: number;
  trenchDepthM?: number;
  /** Optional shortcut for excavation volume when no measured runs are supplied. */
  trenchLengthM?: number;
  manholeCount?: number;
  /**
   * Depth from finished ground level to the crown of the pipe. Only used to
   * derive a trench depth when the user has not measured one. 0.75 m is a
   * working default for a domestic drain under a garden; under a driveway or a
   * road the cover has to be deeper and the user should say so.
   */
  coverDepthM?: number;
}
export interface DrainageCalculationResult {
  marketCode: string;
  totalPipeLengthM: number;
  pipeStockPieces: number;
  runs: Array<{
    lengthM: number;
    diameterMm: number;
    fallMmPerM: number;
    fallTotalMm: number;
    pipePieces: number;
  }>;
  inspectionChambers: number;
  manholes: number;
  beddingVolumeM3: number;
  excavationVolumeM3: number;
  cautions: string[];
}
export function calculateDrainageTakeoff(
  input: DrainageCalculationInput,
): DrainageCalculationResult {
  const marketCode = (input.marketCode || "UNSPECIFIED").toUpperCase();
  const runs = (input.runs ?? []).map((r) => {
    const length = Math.max(0, Number(r.lengthM) || 0);
    const stock = Math.max(0.1, Number(r.pipeStockLengthM) || 6);
    return {
      lengthM: Number(length.toFixed(2)),
      diameterMm: Math.max(0, Number(r.pipeDiameterMm) || 0),
      fallMmPerM: Math.max(0, Number(r.fallMmPerM) || 0),
      fallTotalMm: Number(
        (length * Math.max(0, Number(r.fallMmPerM) || 0)).toFixed(0),
      ),
      pipePieces: ceilCount(length / stock),
    };
  });
  const totalPipeLengthM = runs.reduce((sum, r) => sum + r.lengthM, 0);
  const pipeStockPieces = runs.reduce((sum, r) => sum + r.pipePieces, 0);
  const chambers =
    Math.max(0, input.inspectionChambers ?? 0) +
    (runs.length > 0
      ? runs.reduce(
          (sum, r) =>
            sum +
            ceilCount(
              r.lengthM / Math.max(1, input.chambersPerConnection ?? 30),
            ),
          0,
        )
      : ceilCount(
          Math.max(0, Number(input.trenchLengthM) || 0) /
            Math.max(1, input.chambersPerConnection ?? 30),
        ));

  const trenchLength =
    runs.length > 0
      ? totalPipeLengthM
      : Math.max(0, Number(input.trenchLengthM) || 0);
  // 100 mm when not given. A typed 0 is honoured (pipe laid on a prepared
  // trench bottom), not silently replaced by 100 mm.
  const suppliedDepth = Number(input.beddingDepthM);
  const beddingDepth =
    input.beddingDepthM == null || !Number.isFinite(suppliedDepth)
      ? 0.1
      : Math.max(0, suppliedDepth);
  const waste = 1 + Math.max(0, input.beddingWastePercent ?? 10) / 100;
  const coverDepth = Math.max(0, Number(input.coverDepthM) || 0.75);
  // Working space either side of the pipe for a person to joint and compact.
  const WORKING_SPACE_M = 0.3;
  /** Granular bedding either side of the pipe barrel. */
  const BEDDING_SIDE_M = 0.15;

  /**
   * Bedding and excavation are computed per run, not once for the whole
   * network. Using the largest diameter for every metre overstated bedding and
   * trench width wherever a 110 mm branch ran beside a 160 mm main, and left
   * the trench depth independent of the pipe it had to contain.
   */
  let beddingVolume = 0;
  let excavationVolume = 0;
  const gradientCautions: string[] = [];

  /**
   * Minimum self-cleansing gradient, mm of fall per metre, by pipe size: 1 in
   * 60 at 75 mm, 1 in 80 at 110 mm, 1 in 150 at 160 mm, then 1 in 200 at 200 mm,
   * 1 in 250 at 250 mm and 1 in 315 at 315 mm. A bigger pipe carries the same
   * solids at a flatter fall, so the smallest pipe not above the run is looked
   * up, and anything above the last row takes the last row: previously a 200 mm
   * run fell through to no minimum at all and a sewer at 1 mm/m drew no caution.
   */
  const MIN_FALL_MM_PER_M: ReadonlyArray<readonly [number, number]> = [
    [40, 20.8], // 1 in 48 (1/4 in/ft per IPC 704.1 / EN 12056)
    [50, 20.8], // 1 in 48 (1/4 in/ft per IPC 704.1)
    [75, 16.7], // 1 in 60
    [110, 12.5], // 1 in 80
    [160, 6.7], // 1 in 150
    [200, 5.0], // 1 in 200
    [250, 4.0], // 1 in 250
    [315, 3.2], // 1 in 315
  ];
  const minFallFor = (diameterMm: number): number => {
    const hit = MIN_FALL_MM_PER_M.find(([d]) => diameterMm <= d);
    return hit ? hit[1] : MIN_FALL_MM_PER_M[MIN_FALL_MM_PER_M.length - 1][1];
  };

  for (const run of runs) {
    const diameterM = run.diameterMm / 1000;
    // Bedding surrounds the pipe with 150 mm each side; the trench adds the
    // working space a person needs on top of that, not another full allowance.
    const beddingWidth = Math.max(
      diameterM + 2 * BEDDING_SIDE_M,
      Math.max(0, input.beddingWidthFactor ?? 2) * diameterM,
    );
    beddingVolume += run.lengthM * beddingWidth * beddingDepth * waste;

    // A width or depth the user measured wins: it describes their ground, and
    // the derived figure is only a default for when nothing was entered.
    const statedWidth =
      Number(input.trenchWidthM) > 0 ? Number(input.trenchWidthM) : null;
    const statedDepth =
      Number(input.trenchDepthM) > 0 ? Number(input.trenchDepthM) : null;
    const derivedWidth = diameterM + 2 * WORKING_SPACE_M;
    const derivedDepth = coverDepth + diameterM + beddingDepth;
    const width = statedWidth ?? derivedWidth;
    const depth = statedDepth ?? derivedDepth;
    if (statedDepth !== null && statedDepth < derivedDepth) {
      gradientCautions.push(
        `The entered ${statedDepth} m trench depth leaves less than the ${coverDepth} m cover plus pipe and bedding for a ${run.diameterMm} mm pipe (${Number(derivedDepth.toFixed(2))} m needed).`,
      );
    }
    excavationVolume += run.lengthM * width * depth;

    const minFall = minFallFor(run.diameterMm);
    if (
      run.diameterMm > 0 &&
      minFall !== null &&
      run.fallMmPerM > 0 &&
      run.fallMmPerM < minFall
    ) {
      gradientCautions.push(
        `${run.diameterMm} mm run falls ${run.fallMmPerM} mm/m, below the ${minFall} mm/m usually needed to keep solids moving; confirm the gradient before ordering pipe.`,
      );
    }
    if (run.diameterMm > 0 && run.fallMmPerM === 0) {
      gradientCautions.push(
        `${run.diameterMm} mm run was entered with no fall; a level drain will silt up.`,
      );
    }
  }

  if (runs.length === 0) {
    // No measured runs: fall back to a single trench of the entered size.
    // A shortcut trench the user measured is taken at face value, the same way
    // a measured run is; the derived size is only the default.
    const width =
      Number(input.trenchWidthM) > 0 ? Number(input.trenchWidthM) : 0.45;
    const depth =
      Number(input.trenchDepthM) > 0 ? Number(input.trenchDepthM) : 0.75;
    excavationVolume = trenchLength * width * depth;
    beddingVolume = trenchLength * width * beddingDepth * waste;
  }

  return {
    marketCode,
    totalPipeLengthM: Number(totalPipeLengthM.toFixed(2)),
    pipeStockPieces,
    runs,
    inspectionChambers: chambers,
    manholes: Math.max(0, input.manholeCount ?? 0),
    beddingVolumeM3: Number(beddingVolume.toFixed(3)),
    excavationVolumeM3: Number(excavationVolume.toFixed(2)),
    cautions: [
      "Pipe diameter, gradient, capacity, material, connection and chamber spacing require project-specific hydraulic and local-code design.",
      `Trench width allows ${WORKING_SPACE_M * 1000} mm of working space each side of the pipe and depth is cover plus pipe and bedding, measured per run; it excludes battering, groundwater, shoring and swell.`,
      ...gradientCautions,
      ...(beddingDepth < 0.1
        ? [
            `A ${Math.round(beddingDepth * 1000)} mm bed is thinner than the 100 mm granular bed under the pipe that is usual for flexible drain pipes (for example BS EN 1610 and Approved Document H). Confirm the bedding class with the pipe maker and the drainage design before ordering.`,
          ]
        : []),
    ],
  };
}

export interface ManningGravityFlowResult {
  velocityMPerS: number;
  velocityFtPerS: number;
  flowRateLitresPerSecond: number;
  flowRateGpm: number;
  flowRateM3PerS: number;
  flowRateCfs: number;
  hydraulicRadiusM: number;
  wettedAreaM2: number;
  wettedPerimeterM: number;
  depthFraction: number;
  isSelfCleansing: boolean;
  isScourSafe: boolean;
}

/**
 * Calculates gravity pipe flow capacity and velocity using Manning formula:
 * V = (1/n) * R^(2/3) * S^(1/2)
 * Q = V * A
 *
 * @param diameterMm Pipe internal diameter in mm
 * @param fallMmPerM Pipe gradient / slope in mm fall per metre (e.g. 12.5 for 1 in 80)
 * @param nRoughness Manning n roughness (default 0.010 for smooth plastic/PVC/HDPE, 0.013 for clay/concrete)
 * @param depthFraction Proportion of depth filled (0.5 for half-full, 1.0 for full)
 */
export function calculateManningGravityFlow(
  diameterMm: number,
  fallMmPerM: number,
  nRoughness: number = 0.01,
  depthFraction: number = 0.5,
): ManningGravityFlowResult | null {
  if (
    !Number.isFinite(diameterMm) ||
    diameterMm <= 0 ||
    !Number.isFinite(fallMmPerM) ||
    fallMmPerM <= 0 ||
    !Number.isFinite(nRoughness) ||
    nRoughness <= 0 ||
    !Number.isFinite(depthFraction) ||
    depthFraction <= 0
  ) {
    return null;
  }

  const dM = diameterMm / 1000;
  const slope = fallMmPerM / 1000; // m/m
  const cappedDepth = Math.min(Math.max(depthFraction, 0.001), 1.0);

  let areaM2: number;
  let perimeterM: number;
  let hydRadiusM: number;

  if (cappedDepth >= 0.999) {
    // 100% full pipe flow
    areaM2 = (Math.PI * dM * dM) / 4;
    perimeterM = Math.PI * dM;
    hydRadiusM = dM / 4;
  } else if (Math.abs(cappedDepth - 0.5) < 0.001) {
    // Exactly half-full flow (theta = PI)
    areaM2 = (Math.PI * dM * dM) / 8;
    perimeterM = (Math.PI * dM) / 2;
    hydRadiusM = dM / 4;
  } else {
    // Exact circular open-channel trigonometry:
    // y = depth of water = cappedDepth * dM
    // cos(theta / 2) = 1 - 2*(y / dM) = 1 - 2*cappedDepth
    const cosHalfTheta = Math.max(-1, Math.min(1, 1 - 2 * cappedDepth));
    const theta = 2 * Math.acos(cosHalfTheta); // subtended angle in radians (0 to 2*PI)
    areaM2 = ((dM * dM) / 8) * (theta - Math.sin(theta));
    perimeterM = (dM * theta) / 2;
    hydRadiusM = perimeterM > 0 ? areaM2 / perimeterM : dM / 4;
  }

  const velocity =
    (1 / nRoughness) * Math.pow(hydRadiusM, 2 / 3) * Math.sqrt(slope);
  const flowM3s = velocity * areaM2;
  const flowLps = flowM3s * 1000;

  const velocityFtPerS = Number((velocity * 3.28084).toFixed(3));
  const flowRateGpm = Number((flowLps * 15.850323).toFixed(2));
  const flowRateCfs = Number((flowM3s * 35.314667).toFixed(4));

  return {
    velocityMPerS: Number(velocity.toFixed(3)),
    velocityFtPerS,
    flowRateLitresPerSecond: Number(flowLps.toFixed(2)),
    flowRateGpm,
    flowRateM3PerS: Number(flowM3s.toFixed(5)),
    flowRateCfs,
    hydraulicRadiusM: Number(hydRadiusM.toFixed(4)),
    wettedAreaM2: Number(areaM2.toFixed(5)),
    wettedPerimeterM: Number(perimeterM.toFixed(4)),
    depthFraction: Number(cappedDepth.toFixed(3)),
    isSelfCleansing: velocity >= 0.75,
    isScourSafe: velocity <= 3.0,
  };
}
