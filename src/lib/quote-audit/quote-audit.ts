/**
 * The audit of a contractor's quote: does it add up, does it hide anything,
 * and is it fair against the visitor's own estimate and the market price book?
 *
 * Every finding says what was found, how much money it touches, and the
 * question to put to the contractor. Nothing is a verdict without evidence:
 * a stage the estimate does not cover is reported as not judged, and a quote
 * with nothing to compare against says so instead of calling itself fair.
 *
 * PURE module: no I/O, no currency formatting (the caller formats amounts).
 */
import {
  BUILD_STAGE_LABELS,
  costKindOfText,
  stageOfText,
  type BuildStage,
  type CostKind,
} from "./build-stages";
import type { EstimateBaseline, BaselineMaterial } from "./estimate-baseline";
import type { ReadQuoteLine, StatedTotal } from "./quote-reader";

export interface AuditLineInput extends ReadQuoteLine {
  /** The stage the visitor put the line in; read from its words when absent. */
  stage?: BuildStage | null;
  kind?: CostKind;
  /** The market price book's rate for the line, when the visitor matched one. */
  priceBook?: { rate: number; unit: string; name: string } | null;
}

export interface AuditInput {
  lines: AuditLineInput[];
  statedTotals?: StatedTotal[];
  paymentTerms?: string[];
  baseline?: EstimateBaseline | null;
  /** Band either side of a reference that still counts as fair. Default 15%. */
  fairBand?: number;
  /** Formats money in findings and questions; plain numbers by default. */
  money?: (value: number) => string;
}

export type RateStatus = "fair" | "over" | "under" | "none";

export interface AuditedLine {
  key: string;
  description: string;
  stage: BuildStage | null;
  kind: CostKind;
  quantity: number | null;
  unit: string;
  rate: number | null;
  /** What the line charges: its stated amount, else quantity x rate. */
  charged: number;
  /** quantity x rate, when both are given. */
  computed: number | null;
  /** The rate it was judged against and where that came from. */
  reference: {
    rate: number;
    unit: string;
    label: string;
    source: "estimate" | "price-book";
  } | null;
  rateDeltaFraction: number | null;
  rateStatus: RateStatus;
}

export type StageStatus =
  "fair" | "high" | "very_high" | "low" | "missing" | "not_estimated";

export interface StageComparison {
  stage: BuildStage;
  label: string;
  quoted: number;
  estimated: number | null;
  deltaFraction: number | null;
  status: StageStatus;
}

export type Severity = "high" | "medium" | "low";

export interface AuditFlag {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  /** Money the finding touches, in the quote's currency. */
  amount: number | null;
  lineKeys: string[];
  /** What to ask the contractor. */
  question: string;
}

export type VerdictLevel =
  "fair" | "questions" | "overpriced" | "too_low" | "unclear";

export interface QuoteAudit {
  lines: AuditedLine[];
  totals: {
    charged: number;
    statedTotal: number | null;
    byKind: Record<CostKind, number>;
    /** Lines whose stage the words did not give (cement, sand, rods...). */
    unassigned: number;
  };
  stages: StageComparison[];
  /** The quote against the estimate over the same scope, when there is one. */
  overall: {
    quoted: number;
    estimated: number;
    deltaFraction: number;
    status: "fair" | "high" | "very_high" | "low";
    /** Quote money for work the estimate does not cover (finishes, services...). */
    outsideEstimate: number;
    basis: string;
  } | null;
  flags: AuditFlag[];
  /** Money the quote charges that its own arithmetic does not support. */
  arithmeticExcess: number;
  verdict: { level: VerdictLevel; headline: string; summary: string };
  questions: string[];
}

const DEFAULT_BAND = 0.15;
const round2 = (value: number) => Math.round(value * 100) / 100;
const positive = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

const UNIT_ALIASES: Record<string, string> = {
  bags: "bag",
  tons: "tonne",
  ton: "tonne",
  tonnes: "tonne",
  t: "tonne",
  pcs: "piece",
  pc: "piece",
  pieces: "piece",
  nos: "piece",
  no: "piece",
  "no.": "piece",
  number: "piece",
  numbers: "piece",
  units: "piece",
  unit: "piece",
  each: "piece",
  ea: "piece",
  lengths: "length",
  sheets: "sheet",
  trips: "trip",
  loads: "trip",
  load: "trip",
  tippers: "trip",
  tipper: "trip",
  sqm: "m2",
  "m²": "m2",
  "sq m": "m2",
  cum: "m3",
  "m³": "m3",
  litres: "litre",
  liters: "litre",
  liter: "litre",
  l: "litre",
  drums: "drum",
  rolls: "roll",
  bundles: "bundle",
  days: "day",
  lm: "m",
  rm: "m",
  metres: "m",
  meters: "m",
  metre: "m",
  meter: "m",
};

/**
 * Units are the same only when they name the same thing: "bags" and "bag",
 * "pcs" and "nos". A bag and a tonne are never converted into each other.
 */
export const sameUnit = (a: string, b: string) => {
  const norm = (unit: string) => {
    const key = unit.trim().toLowerCase().replace(/\s+/g, " ");
    return UNIT_ALIASES[key] ?? key;
  };
  return norm(a) !== "" && norm(a) === norm(b);
};

const STOP = new Set([
  "the",
  "and",
  "for",
  "of",
  "with",
  "per",
  "supply",
  "supplied",
  "delivery",
  "delivered",
  "to",
  "site",
  "quality",
  "good",
  "best",
  "type",
  "grade",
]);
const tokens = (text: string) =>
  new Set(
    text
      .toLowerCase()
      .replace(/(\d+)\s*(mm|inch|in|")/g, "$1mm ")
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 3 && !STOP.has(word))
      .map((word) =>
        word.endsWith("s") && word.length > 4 ? word.slice(0, -1) : word,
      ),
  );

/**
 * The estimate's own material for a quote line: the same unit and most of the
 * estimate item's words. "Dangote cement 42.5R" finds "Cement (50 kg bag)".
 */
export function matchEstimateMaterial(
  line: Pick<AuditLineInput, "description" | "unit">,
  materials: BaselineMaterial[],
): BaselineMaterial | null {
  const words = tokens(line.description);
  let best: BaselineMaterial | null = null;
  let bestScore = 0;
  for (const material of materials) {
    if (!sameUnit(line.unit, material.unit)) continue;
    const label = tokens(material.label);
    if (label.size === 0) continue;
    let shared = 0;
    for (const word of label) if (words.has(word)) shared += 1;
    // Sizes must agree: a 12 mm rod is not a 16 mm rod.
    const sizes = [...label].filter((word) => /^\d+mm$/.test(word));
    if (sizes.some((size) => !words.has(size))) continue;
    const score = shared / label.size;
    if (shared > 0 && score >= 0.5 && score > bestScore) {
      best = material;
      bestScore = score;
    }
  }
  return best;
}

const LUMP_UNITS =
  /^(ls|l\/s|lump ?sum|sum|lot|job|item|provisional( sum)?|ps)$/i;
const VAGUE =
  /^(materials?|misc\w*|sundr\w*|others?|extras?|general|various|items?|costs?|labou?r|work|works|expenses?|logistics|incidentals?|petty\s+\w+|balance)\.?$/i;
const CONTINGENCY =
  /\b(contingenc\w*|misc\w*|sundr\w*|unforeseen|incidentals?|provisional)\b/i;

/** The biggest share the terms ask for before work starts, and the line saying so. */
export function upfrontShare(
  terms: string[],
): { percent: number; line: string } | null {
  let found: { percent: number; line: string } | null = null;
  for (const line of terms) {
    // Each clause on its own: "Mobilisation 30%, then 35% at lintel" asks
    // 30% upfront, not 35%.
    for (const clause of line.split(/[,;]|\bthen\b|\band\b/i)) {
      const upfront =
        /\b(deposit|advance|upfront|up-front|mobili[sz]ation|before|initial|first|commencement|start)\b/i.test(
          clause,
        );
      if (!upfront) continue;
      if (/\b(full payment|pay(ment)? in full)\b|100\s*%/i.test(clause)) {
        if (!found || found.percent < 100) found = { percent: 100, line };
        continue;
      }
      for (const match of clause.matchAll(/(\d{1,3}(?:\.\d+)?)\s*%/g)) {
        const percent = Number(match[1]);
        if (
          percent > 0 &&
          percent <= 100 &&
          (!found || percent > found.percent)
        )
          found = { percent, line };
      }
    }
  }
  return found;
}

const statusOf = (delta: number): "fair" | "high" | "very_high" | "low" =>
  delta > 0.3
    ? "very_high"
    : delta > DEFAULT_BAND
      ? "high"
      : delta < -0.25
        ? "low"
        : "fair";

export function auditQuote(input: AuditInput): QuoteAudit {
  const M = (value: number | null | undefined) =>
    input.money ? input.money(value ?? 0) : String(round2(value ?? 0));
  const band =
    input.fairBand !== undefined && input.fairBand >= 0
      ? input.fairBand
      : DEFAULT_BAND;
  const baseline = input.baseline ?? null;
  const flags: AuditFlag[] = [];
  let arithmeticExcess = 0;

  const lines: AuditedLine[] = input.lines.map((line) => {
    const stage =
      line.stage !== undefined ? line.stage : stageOfText(line.description);
    const kind = line.kind ?? costKindOfText(line.description);
    const computed =
      positive(line.quantity) && positive(line.rate)
        ? round2(line.quantity * line.rate)
        : null;
    const charged = positive(line.amount)
      ? line.amount
      : (computed ??
        (positive(line.rate) && !positive(line.quantity) ? line.rate : 0));

    let reference: AuditedLine["reference"] = null;
    if (positive(line.rate) && positive(line.quantity)) {
      if (
        line.priceBook &&
        positive(line.priceBook.rate) &&
        sameUnit(line.unit, line.priceBook.unit)
      )
        reference = {
          rate: line.priceBook.rate,
          unit: line.priceBook.unit,
          label: line.priceBook.name,
          source: "price-book",
        };
      else if (baseline) {
        const material = matchEstimateMaterial(line, baseline.materials);
        if (material)
          reference = {
            rate: material.unitPrice,
            unit: material.unit,
            label: material.label,
            source: "estimate",
          };
      }
    }
    // The line's own rate: stated, or worked back from its amount.
    const rate = positive(line.rate)
      ? line.rate
      : positive(line.quantity) && positive(line.amount)
        ? line.amount / line.quantity
        : null;
    let rateDeltaFraction: number | null = null;
    let rateStatus: RateStatus = "none";
    if (reference && rate !== null) {
      rateDeltaFraction = (rate - reference.rate) / reference.rate;
      rateStatus =
        rateDeltaFraction > band
          ? "over"
          : rateDeltaFraction < -band
            ? "under"
            : "fair";
    }
    return {
      key: line.key,
      description: line.description,
      stage,
      kind,
      quantity: positive(line.quantity) ? line.quantity : null,
      unit: line.unit,
      rate,
      charged: round2(charged),
      computed,
      reference,
      rateDeltaFraction,
      rateStatus,
    };
  });

  const charged = round2(lines.reduce((sum, line) => sum + line.charged, 0));
  const byKind: Record<CostKind, number> = {
    material: 0,
    labour: 0,
    plant: 0,
    fees: 0,
  };
  for (const line of lines) byKind[line.kind] += line.charged;
  const unassigned = lines
    .filter((line) => line.stage === null)
    .reduce((s, l) => s + l.charged, 0);

  // ── Does it add up? ──
  input.lines.forEach((line, index) => {
    const audited = lines[index];
    if (audited.computed === null || !positive(line.amount)) return;
    const gap = line.amount - audited.computed;
    if (Math.abs(gap) <= Math.max(1, audited.computed * 0.005)) return;
    if (gap > 0) arithmeticExcess += gap;
    flags.push({
      id: `maths-${line.key}`,
      severity: gap > 0 ? "high" : "low",
      title:
        gap > 0
          ? `"${line.description}" charges more than its own quantity × rate`
          : `"${line.description}" charges less than its own quantity × rate`,
      detail: `${line.quantity} ${line.unit || "units"} × ${M(line.rate)} is ${M(audited.computed)}, but the line says ${M(line.amount)}.`,
      amount: round2(Math.abs(gap)),
      lineKeys: [line.key],
      question: `For "${line.description}", ${line.quantity} × ${M(line.rate)} comes to ${M(audited.computed)}, not ${M(line.amount)}. Which figure is right?`,
    });
  });

  const totals = (input.statedTotals ?? []).filter(
    (total) => total.kind === "total",
  );
  const statedTotal = totals.length ? totals[totals.length - 1].amount : null;
  if (statedTotal !== null && lines.length > 0) {
    const gap = statedTotal - charged;
    if (Math.abs(gap) > Math.max(1, charged * 0.005)) {
      if (gap > 0) arithmeticExcess += gap;
      flags.push({
        id: "total",
        severity: gap > 0 ? "high" : "medium",
        title:
          gap > 0
            ? "The quote's total is more than its lines add up to"
            : "The quote's total is less than its lines add up to",
        detail: `The lines add up to ${M(charged)}; the quote's total says ${M(statedTotal)}.`,
        amount: round2(Math.abs(gap)),
        lineKeys: [],
        question:
          gap > 0
            ? `The items add up to ${M(charged)}, but the total is ${M(statedTotal)}. What is the extra ${M(gap)} for?`
            : `The items add up to ${M(charged)}, but the total is ${M(statedTotal)}. Is something left out of the items, or is the total wrong?`,
      });
    }
  }

  // ── Is anything charged twice? ──
  const seen = new Map<string, AuditedLine>();
  for (const line of lines) {
    const key = [...tokens(line.description)].sort().join(" ");
    if (!key) continue;
    const earlier = seen.get(key);
    if (
      earlier &&
      (Math.abs(earlier.charged - line.charged) < 1 ||
        (earlier.quantity !== null && earlier.quantity === line.quantity))
    ) {
      flags.push({
        id: `duplicate-${line.key}`,
        severity: "high",
        title: `"${line.description}" appears twice`,
        detail: `The same item is charged on two lines (${M(earlier.charged)} and ${M(line.charged)}).`,
        amount: line.charged,
        lineKeys: [earlier.key, line.key],
        question: `"${line.description}" is on the quote twice. Is that two different things, or a double charge?`,
      });
    } else seen.set(key, line);
  }

  // ── What can't be checked? ──
  const base = Math.max(charged, 1);
  const lumps = lines.filter(
    (line) =>
      (line.quantity === null || LUMP_UNITS.test(line.unit.trim())) &&
      line.charged >= base * (LUMP_UNITS.test(line.unit.trim()) ? 0.05 : 0.1),
  );
  if (lumps.length) {
    const amount = lumps.reduce((sum, line) => sum + line.charged, 0);
    flags.push({
      id: "lump-sums",
      severity: amount >= base * 0.3 ? "high" : "medium",
      title: `${lumps.length === 1 ? "One line is" : `${lumps.length} lines are`} a lump sum with no quantities`,
      detail: `${lumps.map((line) => `"${line.description}"`).join(", ")}: ${Math.round((amount / base) * 100)}% of the quote cannot be checked because it gives no quantity or rate.`,
      amount: round2(amount),
      lineKeys: lumps.map((line) => line.key),
      question: `Please break down ${lumps.map((line) => `"${line.description}"`).join(", ")} into quantities and rates, so I can see what I am paying for.`,
    });
  }
  const vague = lines.filter(
    (line) =>
      (VAGUE.test(line.description.trim()) ||
        line.description.trim().length < 4) &&
      line.charged >= base * 0.03,
  );
  if (vague.length) {
    const amount = vague.reduce((sum, line) => sum + line.charged, 0);
    flags.push({
      id: "vague",
      severity: "medium",
      title: "Some lines do not say what they are for",
      detail: `${vague.map((line) => `"${line.description}"`).join(", ")} name no item or work.`,
      amount: round2(amount),
      lineKeys: vague.map((line) => line.key),
      question: `What exactly is covered by ${vague.map((line) => `"${line.description}"`).join(", ")}?`,
    });
  }
  const loose = lines.filter((line) => CONTINGENCY.test(line.description));
  const looseAmount = loose.reduce((sum, line) => sum + line.charged, 0);
  if (looseAmount > base * 0.1) {
    flags.push({
      id: "contingency",
      severity: "medium",
      title: `Contingency and miscellaneous lines are ${Math.round((looseAmount / base) * 100)}% of the quote`,
      detail:
        "A contingency is money for the unexpected. More than about 10% is unusual, and it should be yours to release, not paid as part of the price.",
      amount: round2(looseAmount),
      lineKeys: loose.map((line) => line.key),
      question:
        "Can the contingency be kept aside and only paid against work we agree was extra?",
    });
  }
  const unitless = lines.filter(
    (line) => line.quantity !== null && !line.unit.trim(),
  );
  if (unitless.length) {
    flags.push({
      id: "units",
      severity: "low",
      title: "Some quantities have no unit",
      detail: `${unitless.map((line) => `"${line.description}"`).join(", ")}: a number with no unit (bags? tonnes? trips?) cannot be checked.`,
      amount: null,
      lineKeys: unitless.map((line) => line.key),
      question: `What units are the quantities for ${unitless.map((line) => `"${line.description}"`).join(", ")} in?`,
    });
  }

  // ── How is it paid? ──
  const upfront = upfrontShare(input.paymentTerms ?? []);
  if (upfront && upfront.percent >= 30) {
    flags.push({
      id: "upfront",
      severity: upfront.percent >= 50 ? "high" : "medium",
      title: `${upfront.percent}% is asked before the work starts`,
      detail: `"${upfront.line}". Paying most of the money ahead of the work leaves you nothing to hold back if the work stops or falls short. A deposit of 20–30% with the rest paid as each stage is finished is safer.`,
      amount:
        upfront.percent < 100 && charged > 0
          ? round2((charged * upfront.percent) / 100)
          : charged || null,
      lineKeys: [],
      question: `Can we pay a smaller deposit and the rest as each stage is finished and checked, instead of ${upfront.percent}% upfront?`,
    });
  } else if (
    !upfront &&
    (input.paymentTerms ?? []).length === 0 &&
    lines.length > 0
  ) {
    flags.push({
      id: "no-terms",
      severity: "low",
      title: "The quote does not say how it is to be paid",
      detail:
        "Agree in writing how much is paid when, tied to stages of finished work, before any money moves.",
      amount: null,
      lineKeys: [],
      question:
        "How do you want to be paid? I would like to pay by stage, as each stage is finished.",
    });
  }

  // ── Is it fair? Line rates against the estimate and the price book. ──
  for (const line of lines) {
    if (
      line.rateStatus !== "over" ||
      !line.reference ||
      line.rate === null ||
      line.quantity === null
    )
      continue;
    const excess = (line.rate - line.reference.rate) * line.quantity;
    const pct = Math.round((line.rateDeltaFraction ?? 0) * 100);
    flags.push({
      id: `rate-${line.key}`,
      severity: (line.rateDeltaFraction ?? 0) > 0.3 ? "high" : "medium",
      title: `"${line.description}" is priced ${pct}% above ${line.reference.source === "estimate" ? "your estimate" : "the market price book"}`,
      detail: `${M(line.rate)} per ${line.unit} against ${M(line.reference.rate)} per ${line.reference.unit} for ${line.reference.label}.`,
      amount: round2(excess),
      lineKeys: [line.key],
      question: `You have "${line.description}" at ${line.rate} per ${line.unit}. I am seeing about ${line.reference.rate}. Can you match that, or tell me what makes yours different?`,
    });
  }

  // ── Stage by stage, and overall, against the estimate. ──
  const quotedByStage = new Map<BuildStage, number>();
  for (const line of lines)
    if (line.stage)
      quotedByStage.set(
        line.stage,
        (quotedByStage.get(line.stage) ?? 0) + line.charged,
      );
  const estimateByStage = new Map<BuildStage, number>();
  for (const stage of baseline?.stages ?? [])
    estimateByStage.set(
      stage.stage,
      (estimateByStage.get(stage.stage) ?? 0) + stage.total,
    );

  const stageKeys = [
    ...new Set<BuildStage>([
      ...estimateByStage.keys(),
      ...quotedByStage.keys(),
    ]),
  ];
  const stages: StageComparison[] = stageKeys.map((stage) => {
    const quoted = round2(quotedByStage.get(stage) ?? 0);
    const estimated = estimateByStage.has(stage)
      ? round2(estimateByStage.get(stage)!)
      : null;
    if (estimated === null)
      return {
        stage,
        label: BUILD_STAGE_LABELS[stage],
        quoted,
        estimated,
        deltaFraction: null,
        status: "not_estimated" as const,
      };
    if (quoted === 0)
      return {
        stage,
        label: BUILD_STAGE_LABELS[stage],
        quoted,
        estimated,
        deltaFraction: null,
        status: "missing" as const,
      };
    const deltaFraction = estimated > 0 ? (quoted - estimated) / estimated : 0;
    return {
      stage,
      label: BUILD_STAGE_LABELS[stage],
      quoted,
      estimated,
      deltaFraction,
      status: statusOf(deltaFraction),
    };
  });

  let overall: QuoteAudit["overall"] = null;
  if (baseline && charged > 0) {
    const outsideEstimate = lines
      .filter(
        (line) =>
          line.stage !== null &&
          !estimateByStage.has(line.stage) &&
          line.stage !== "fees_and_overheads",
      )
      .reduce((sum, line) => sum + line.charged, 0);
    const quoted = charged - outsideEstimate;
    const itemised = charged > 0 ? (charged - unassigned) / charged : 0;
    const covered = stages.filter(
      (stage) => stage.estimated !== null && stage.quoted > 0,
    );
    const stageSum = [...estimateByStage.values()].reduce((s, v) => s + v, 0);
    let estimated = baseline.grandTotal;
    let basis = `the whole estimate (${baseline.projectName})`;
    const missing = stages.filter(
      (stage) => stage.status === "missing" && (stage.estimated ?? 0) > 0,
    );
    if (itemised >= 0.5 && missing.length > 0 && stageSum > 0) {
      // Set the quote against the stages it actually prices, with their share
      // of the contingency, so a quote that leaves out the roof is not
      // called cheap for leaving it out.
      const coveredSum = covered.reduce(
        (s, stage) => s + (stage.estimated ?? 0),
        0,
      );
      estimated = coveredSum * (baseline.grandTotal / stageSum);
      basis = `the estimate's ${covered.map((stage) => stage.label.toLowerCase()).join(", ")} (the stages this quote prices), with their share of contingency`;
    }
    if (quoted > 0 && estimated > 0) {
      const deltaFraction = (quoted - estimated) / estimated;
      overall = {
        quoted: round2(quoted),
        estimated: round2(estimated),
        deltaFraction,
        status: statusOf(deltaFraction),
        outsideEstimate: round2(outsideEstimate),
        basis,
      };
    }
    for (const stage of missing) {
      if ((stage.estimated ?? 0) < baseline.grandTotal * 0.03) continue;
      flags.push({
        id: `missing-${stage.stage}`,
        severity: "medium",
        title: `Nothing in the quote is for ${stage.label.toLowerCase()}`,
        detail: `Your estimate puts ${M(stage.estimated)} on ${stage.label.toLowerCase()}. If the quote leaves it out, it can come back later as an extra bill.`,
        amount: stage.estimated,
        lineKeys: [],
        question: `I don't see ${stage.label.toLowerCase()} in the quote. Is it included somewhere, or will it be charged separately?`,
      });
    }
    for (const stage of stages) {
      if (stage.status !== "very_high" && stage.status !== "high") continue;
      if (itemised < 0.5) continue;
      flags.push({
        id: `stage-${stage.stage}`,
        severity: stage.status === "very_high" ? "high" : "medium",
        title: `${stage.label} is ${Math.round((stage.deltaFraction ?? 0) * 100)}% above your estimate`,
        detail: `Quoted ${M(stage.quoted)} against an estimate of ${M(stage.estimated)}.`,
        amount: round2(stage.quoted - (stage.estimated ?? 0)),
        lineKeys: lines
          .filter((line) => line.stage === stage.stage)
          .map((line) => line.key),
        question: `${stage.label} comes to ${M(stage.quoted)}; my estimate is about ${M(stage.estimated)}. Can you walk me through the quantities for it?`,
      });
    }
    const quoteLabourShare = byKind.labour / base;
    const estimateLabourShare =
      baseline.grandTotal > 0 ? baseline.labourTotal / baseline.grandTotal : 0;
    if (byKind.labour > 0 && quoteLabourShare > estimateLabourShare + 0.15) {
      flags.push({
        id: "labour-share",
        severity: "medium",
        title: `Labour is ${Math.round(quoteLabourShare * 100)}% of the quote`,
        detail: `Your estimate has labour at about ${Math.round(estimateLabourShare * 100)}% of the cost.`,
        amount: round2(byKind.labour - estimateLabourShare * base),
        lineKeys: lines
          .filter((line) => line.kind === "labour")
          .map((line) => line.key),
        question:
          "How many workers and how many days is the labour priced on, for each stage?",
      });
    }
  } else if (byKind.labour / base > 0.5 && charged > 0) {
    flags.push({
      id: "labour-share",
      severity: "low",
      title: `Labour is ${Math.round((byKind.labour / base) * 100)}% of the quote`,
      detail:
        "On a house build labour is usually well under half the cost, unless you are buying the materials yourself.",
      amount: null,
      lineKeys: lines
        .filter((line) => line.kind === "labour")
        .map((line) => line.key),
      question:
        "Are the materials included in this quote, or is it labour only?",
    });
  }
  if (overall && overall.status === "low") {
    flags.push({
      id: "too-low",
      severity: "high",
      title: `The quote is ${Math.round(-overall.deltaFraction * 100)}% below your estimate`,
      detail:
        "A quote far below the cost of the materials and labour is how a job is won and then stopped half-way for more money, or finished with less cement and steel than the drawing calls for.",
      amount: round2(overall.estimated - overall.quoted),
      lineKeys: [],
      question:
        "Your price is well below what I expected. Is everything in the drawing included, and will you put the price in writing as fixed?",
    });
  }

  const order: Record<Severity, number> = { high: 0, medium: 1, low: 2 };
  flags.sort(
    (a, b) =>
      order[a.severity] - order[b.severity] ||
      (b.amount ?? 0) - (a.amount ?? 0),
  );

  // ── The verdict ──
  const comparable = lines.some((line) => line.reference) || overall !== null;
  const high = flags.filter((flag) => flag.severity === "high").length;
  const medium = flags.filter((flag) => flag.severity === "medium").length;
  let level: VerdictLevel;
  let headline: string;
  let summary: string;
  if (lines.length === 0) {
    level = "unclear";
    headline = "Nothing to check yet";
    summary =
      "Add the quote's lines, upload the quote, or paste the contractor's message.";
  } else if (
    overall &&
    (overall.status === "very_high" || overall.status === "high")
  ) {
    level = "overpriced";
    headline = `About ${Math.round(overall.deltaFraction * 100)}% above your estimate`;
    summary = `The quote charges ${M(overall.quoted)} for work your estimate puts at ${M(overall.estimated)}. ${high + medium > 0 ? "Go through the findings below before you agree a price." : "Ask the contractor to explain the difference."}`;
  } else if (overall && overall.status === "low") {
    level = "too_low";
    headline = `About ${Math.round(-overall.deltaFraction * 100)}% below your estimate`;
    summary =
      "Cheaper is not always better: make sure everything is included and the price is fixed in writing.";
  } else if (high > 0 || medium > 0) {
    level = "questions";
    headline = `${high + medium} ${high + medium === 1 ? "thing" : "things"} to ask before you agree`;
    summary =
      arithmeticExcess > 0
        ? `The quote's own sums charge ${M(arithmeticExcess)} more than its items support.`
        : "The price may be fine, but these points need an answer first.";
  } else if (comparable) {
    level = "fair";
    headline = overall
      ? "In line with your estimate"
      : "The rates checked are in line with the market";
    summary = overall
      ? `The quote is within ${Math.round(DEFAULT_BAND * 100)}% of your estimate over the same work, and its sums add up.`
      : "Every line that could be checked is within the fair band, and the sums add up.";
  } else {
    level = "unclear";
    headline =
      "The sums add up, but there is nothing to compare the prices with";
    summary =
      "Make an estimate for this building, or match the lines to the market price book, to see whether the prices are fair.";
  }

  const questions = [...new Set(flags.map((flag) => flag.question))];
  return {
    lines,
    totals: { charged, statedTotal, byKind, unassigned: round2(unassigned) },
    stages,
    overall,
    flags,
    arithmeticExcess: round2(arithmeticExcess),
    verdict: { level, headline, summary },
    questions,
  };
}

/**
 * A polite message the visitor can send the contractor with the questions,
 * money formatted by the caller's formatter.
 */
export function contractorMessage(
  audit: QuoteAudit,
  options: { contractorName?: string; projectName?: string } = {},
): string {
  const name = options.contractorName?.trim();
  const project = options.projectName?.trim();
  const greeting = name ? `Hello ${name},` : "Hello,";
  if (audit.questions.length === 0)
    return `${greeting}\n\nThank you for the quote${project ? ` for ${project}` : ""}. Before we agree, please confirm the price is fixed and how payment will be staged against finished work.\n\nThank you.`;
  return [
    greeting,
    "",
    `Thank you for the quote${project ? ` for ${project}` : ""}. Before we agree, I have a few questions:`,
    "",
    ...audit.questions.map((question, index) => `${index + 1}. ${question}`),
    "",
    "Thank you.",
  ].join("\n");
}
