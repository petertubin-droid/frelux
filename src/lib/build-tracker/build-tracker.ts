/**
 * Track My Build: the money actually spent on site, set against the budget
 * the homeowner started with, stage by stage.
 *
 * The one question it answers is the one that keeps owners awake: will the
 * money last until the house is finished? Spend is read against the work
 * done (a stage half-built should have used about half its budget), so a
 * contractor paid ahead of the work, or a stage running over, shows up while
 * there is still time to act, not when the money is gone.
 *
 * PURE module: no I/O. Dates are ISO yyyy-mm-dd strings.
 */
import {
  BUILD_STAGES,
  BUILD_STAGE_LABELS,
  isBuildStage,
  type BuildStage,
  type CostKind,
} from "@/lib/quote-audit/build-stages";
import type { EstimateBaseline } from "@/lib/quote-audit/estimate-baseline";

export type BudgetSource = "estimate" | "quote" | "manual";

export interface TrackerStage {
  stage: BuildStage;
  label: string;
  budget: number;
  /** Share of the stage's work that is finished, 0 to 100, as the owner judges it. */
  progress: number;
}

export interface ReceiptRef {
  name: string;
  type: string;
  /** Private storage path, for signed-in owners. */
  path?: string;
  /** The receipt itself, kept on this device, for owners without an account. */
  dataUrl?: string;
}

export interface TrackerExpense {
  id: string;
  date: string;
  stage: BuildStage | null;
  description: string;
  amount: number;
  kind: CostKind;
  paidTo: string;
  method: "cash" | "transfer" | "pos" | "cheque" | "other";
  receipt: ReceiptRef | null;
}

export interface FundingEntry {
  id: string;
  date: string;
  amount: number;
  source: string;
}

export interface BuildTracker {
  version: 1;
  id: string;
  name: string;
  currencyCode: string;
  marketCode: string;
  createdAt: string;
  updatedAt: string;
  budgetSource: { kind: BudgetSource; label: string };
  stages: TrackerStage[];
  /** Contingency held back for the unexpected, part of the budget. */
  contingency: number;
  funding: FundingEntry[];
  expenses: TrackerExpense[];
}

export type StageHealth =
  | "not_started"
  | "on_track"
  | "paid_ahead"
  | "over_budget"
  | "done"
  | "no_budget";

export interface StageSummary {
  stage: BuildStage;
  label: string;
  budget: number;
  spent: number;
  progress: number;
  /** What the finished share of the work should have cost. */
  earned: number;
  /** Spent minus earned: above zero, money paid for work not yet done. */
  aheadOfWork: number;
  /** Expected final cost of the stage at the rate it is going. */
  forecast: number;
  health: StageHealth;
}

export interface TrackerAlert {
  id: string;
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  stage: BuildStage | null;
  /**
   * The same alert as `track.*` phrases, for the page to show in the visitor's
   * language. `{stage}` is filled with the stage's translated name.
   */
  text: { title: AlertPhrase; detail: AlertPhrase[] };
}

export interface AlertPhrase {
  key: string;
  vars?: Record<string, string | number>;
  /** A counted phrase: the key gets `.one` or `.other`. */
  count?: number;
}

export interface TrackerSummary {
  stages: StageSummary[];
  budget: number;
  spent: number;
  /** Expenses with no stage, still real money out. */
  unassignedSpent: number;
  contingencyLeft: number;
  /** Percent of the whole build done, weighted by stage budget. */
  progress: number;
  forecast: number;
  /** Forecast minus budget: above zero, the build is heading over budget. */
  overrun: number;
  funds: number;
  fundsLeft: number;
  /** Money still to find to finish at the forecast, zero when funded. */
  fundingGap: number;
  /** Average spend per 30 days over the last 90 days of spending. */
  monthlyBurn: number;
  /** Months the money left lasts at that rate, null when nothing is spent recently. */
  runwayMonths: number | null;
  /** Share of the money spent that has no receipt. */
  unreceiptedShare: number;
  byKind: Record<CostKind, number>;
  alerts: TrackerAlert[];
}

const round2 = (value: number) => Math.round(value * 100) / 100;
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const finite = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export const newId = (prefix: string) =>
  `${prefix}-${
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36)
  }`;

/** A new tracker, budgeted from the visitor's estimate. */
export function trackerFromBaseline(
  baseline: EstimateBaseline,
  options: { now?: Date; name?: string } = {},
): BuildTracker {
  const now = options.now ?? new Date();
  const budgets = new Map<BuildStage, number>();
  for (const stage of baseline.stages)
    budgets.set(stage.stage, (budgets.get(stage.stage) ?? 0) + stage.total);
  return {
    version: 1,
    id: newId("build"),
    name: options.name?.trim() || baseline.projectName,
    currencyCode: baseline.currencyCode,
    marketCode: baseline.marketCode,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    budgetSource: {
      kind: "estimate",
      label: `Frelux estimate, ${baseline.createdAt.slice(0, 10)}`,
    },
    stages: [...budgets.entries()].map(([stage, budget]) => ({
      stage,
      label: BUILD_STAGE_LABELS[stage],
      budget: round2(budget),
      progress: 0,
    })),
    contingency: round2(baseline.contingency),
    funding: [],
    expenses: [],
  };
}

/** A new tracker with the budget typed in or taken from a quote, stage by stage. */
export function trackerFromBudgets(
  budgets: Partial<Record<BuildStage, number>>,
  meta: {
    name: string;
    currencyCode: string;
    marketCode: string;
    source: BudgetSource;
    sourceLabel: string;
    contingency?: number;
    now?: Date;
  },
): BuildTracker {
  const now = meta.now ?? new Date();
  return {
    version: 1,
    id: newId("build"),
    name: meta.name.trim() || "My build",
    currencyCode: meta.currencyCode.toUpperCase(),
    marketCode: meta.marketCode.toUpperCase(),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    budgetSource: { kind: meta.source, label: meta.sourceLabel },
    stages: BUILD_STAGES.filter((stage) => finite(budgets[stage]) > 0).map(
      (stage) => ({
        stage,
        label: BUILD_STAGE_LABELS[stage],
        budget: round2(finite(budgets[stage])),
        progress: 0,
      }),
    ),
    contingency: round2(Math.max(0, finite(meta.contingency))),
    funding: [],
    expenses: [],
  };
}

export function summarizeTracker(
  tracker: BuildTracker,
  today: string = isoDate(new Date()),
  format?: (value: number) => string,
): TrackerSummary {
  const spentByStage = new Map<BuildStage, number>();
  let unassignedSpent = 0;
  const byKind: Record<CostKind, number> = {
    material: 0,
    labour: 0,
    plant: 0,
    fees: 0,
  };
  let spent = 0;
  let unreceipted = 0;
  for (const expense of tracker.expenses) {
    const amount = finite(expense.amount);
    if (amount <= 0) continue;
    spent += amount;
    byKind[expense.kind] = (byKind[expense.kind] ?? 0) + amount;
    if (!expense.receipt) unreceipted += amount;
    if (
      expense.stage &&
      tracker.stages.some((stage) => stage.stage === expense.stage)
    )
      spentByStage.set(
        expense.stage,
        (spentByStage.get(expense.stage) ?? 0) + amount,
      );
    else unassignedSpent += amount;
  }

  const stages: StageSummary[] = tracker.stages.map((stage) => {
    const budget = Math.max(0, finite(stage.budget));
    const progress = clamp(finite(stage.progress), 0, 100);
    const done = progress / 100;
    const stageSpent = spentByStage.get(stage.stage) ?? 0;
    const earned = budget * done;
    // At a quarter done or more, the stage's own pace is a fair guide to its
    // final cost; before that, assume the rest costs what was budgeted.
    const forecast =
      progress >= 100
        ? stageSpent
        : done >= 0.25
          ? Math.max(stageSpent, stageSpent / done)
          : Math.max(budget, stageSpent + budget * (1 - done));
    let health: StageHealth;
    if (budget <= 0) health = stageSpent > 0 ? "no_budget" : "not_started";
    else if (progress >= 100)
      health = stageSpent > budget * 1.02 ? "over_budget" : "done";
    else if (stageSpent > budget) health = "over_budget";
    else if (stageSpent === 0 && progress === 0) health = "not_started";
    else if (stageSpent - earned > budget * 0.1) health = "paid_ahead";
    else if (forecast > budget * 1.05) health = "over_budget";
    else health = "on_track";
    return {
      stage: stage.stage,
      label: stage.label || BUILD_STAGE_LABELS[stage.stage],
      budget: round2(budget),
      spent: round2(stageSpent),
      progress,
      earned: round2(earned),
      aheadOfWork: round2(stageSpent - earned),
      forecast: round2(forecast),
      health,
    };
  });

  const stageBudget = stages.reduce((sum, stage) => sum + stage.budget, 0);
  const contingency = Math.max(0, finite(tracker.contingency));
  const budget = stageBudget + contingency;
  const progress =
    stageBudget > 0
      ? stages.reduce((sum, stage) => sum + stage.budget * stage.progress, 0) /
        stageBudget
      : 0;
  // Spending outside the stages comes out of the contingency first.
  const contingencyLeft = Math.max(0, contingency - unassignedSpent);
  const forecast =
    stages.reduce((sum, stage) => sum + stage.forecast, 0) +
    Math.max(contingency, unassignedSpent);
  const funds = tracker.funding.reduce(
    (sum, entry) => sum + Math.max(0, finite(entry.amount)),
    0,
  );
  const fundsLeft = funds - spent;
  const fundingGap = funds > 0 ? Math.max(0, forecast - funds) : 0;

  const recent = tracker.expenses.filter((expense) => {
    const age = daysBetween(expense.date, today);
    return age >= 0 && age < 90 && finite(expense.amount) > 0;
  });
  const firstRecent = recent.reduce(
    (first, expense) => (expense.date < first ? expense.date : first),
    today,
  );
  const window = clamp(daysBetween(firstRecent, today) + 1, 30, 90);
  const monthlyBurn =
    recent.reduce((sum, expense) => sum + finite(expense.amount), 0) /
    (window / 30);
  const runwayMonths =
    funds > 0 && monthlyBurn > 0 ? Math.max(0, fundsLeft) / monthlyBurn : null;

  const alerts: TrackerAlert[] = [];
  const money = (value: number) => (format ? format(value) : round2(value));
  for (const stage of stages) {
    if (stage.health === "over_budget" && stage.spent > stage.budget)
      alerts.push({
        id: `over-${stage.stage}`,
        severity: "high",
        title: `${stage.label} has gone over its budget`,
        detail: `Spent ${money(stage.spent)} against a budget of ${money(stage.budget)}${stage.progress < 100 ? `, with ${100 - stage.progress}% of the work still to do` : ""}.`,
        stage: stage.stage,
        text: {
          title: { key: "track.alert.over.title" },
          detail: [
            {
              key:
                stage.progress < 100
                  ? "track.alert.over.detail_open"
                  : "track.alert.over.detail",
              vars: {
                spent: money(stage.spent),
                budget: money(stage.budget),
                pct: 100 - stage.progress,
              },
            },
          ],
        },
      });
    else if (stage.health === "over_budget")
      alerts.push({
        id: `pace-${stage.stage}`,
        severity: "medium",
        title: `${stage.label} is heading over budget`,
        detail: `At the rate it is going it will cost about ${money(stage.forecast)}, against a budget of ${money(stage.budget)}.`,
        stage: stage.stage,
        text: {
          title: { key: "track.alert.pace.title" },
          detail: [
            {
              key: "track.alert.pace.detail",
              vars: {
                forecast: money(stage.forecast),
                budget: money(stage.budget),
              },
            },
          ],
        },
      });
    else if (stage.health === "paid_ahead")
      alerts.push({
        id: `ahead-${stage.stage}`,
        severity: "medium",
        title: `${stage.label}: paid ahead of the work`,
        detail: `${money(stage.aheadOfWork)} has been paid for work not yet done (${stage.progress}% done, ${Math.round((stage.spent / Math.max(stage.budget, 1)) * 100)}% of the budget spent). Hold the next payment until the work catches up.`,
        stage: stage.stage,
        text: {
          title: { key: "track.alert.ahead.title" },
          detail: [
            {
              key: "track.alert.ahead.detail",
              vars: {
                ahead: money(stage.aheadOfWork),
                done: stage.progress,
                spentPct: Math.round(
                  (stage.spent / Math.max(stage.budget, 1)) * 100,
                ),
              },
            },
          ],
        },
      });
    else if (stage.health === "no_budget")
      alerts.push({
        id: `nobudget-${stage.stage}`,
        severity: "low",
        title: `${stage.label} has spending but no budget`,
        detail: `Give ${stage.label.toLowerCase()} a budget so its spending can be tracked.`,
        stage: stage.stage,
        text: {
          title: { key: "track.alert.nobudget.title" },
          detail: [{ key: "track.alert.nobudget.detail" }],
        },
      });
  }
  if (budget > 0 && forecast > budget * 1.03)
    alerts.push({
      id: "overrun",
      severity: forecast > budget * 1.15 ? "high" : "medium",
      title: `The build is heading ${Math.round(((forecast - budget) / budget) * 100)}% over budget`,
      detail: `Expected final cost about ${money(forecast)} against a budget of ${money(budget)}.`,
      stage: null,
      text: {
        title: {
          key: "track.alert.overrun.title",
          vars: { pct: Math.round(((forecast - budget) / budget) * 100) },
        },
        detail: [
          {
            key: "track.alert.overrun.detail",
            vars: { forecast: money(forecast), budget: money(budget) },
          },
        ],
      },
    });
  if (fundingGap > 0)
    alerts.push({
      id: "funding-gap",
      severity: "high",
      title: "The money set aside will not finish the build",
      detail: `About ${money(fundingGap)} more is needed to finish at the current forecast.${runwayMonths !== null ? ` At the current pace the money left lasts about ${runwayMonths < 1 ? "less than a month" : `${Math.floor(runwayMonths)} month${Math.floor(runwayMonths) === 1 ? "" : "s"}`}.` : ""}`,
      stage: null,
      text: {
        title: { key: "track.alert.gap.title" },
        detail: [
          { key: "track.alert.gap.detail", vars: { gap: money(fundingGap) } },
          ...(runwayMonths === null
            ? []
            : runwayMonths < 1
              ? [{ key: "track.alert.gap.lasts_under_one" }]
              : [
                  {
                    key: "track.alert.gap.lasts",
                    count: Math.floor(runwayMonths),
                  },
                ]),
        ],
      },
    });
  else if (runwayMonths !== null && runwayMonths < 2 && progress < 100)
    alerts.push({
      id: "runway",
      severity: "medium",
      title: "The money left runs out within two months at this pace",
      detail: `About ${money(Math.max(0, fundsLeft))} left, spending about ${money(monthlyBurn)} a month.`,
      stage: null,
      text: {
        title: { key: "track.alert.runway.title" },
        detail: [
          {
            key: "track.alert.runway.detail",
            vars: {
              left: money(Math.max(0, fundsLeft)),
              burn: money(monthlyBurn),
            },
          },
        ],
      },
    });
  if (funds > 0 && fundsLeft < 0)
    alerts.push({
      id: "overspent-funds",
      severity: "high",
      title: "More has been spent than the money recorded",
      detail: `Spent ${money(spent)} against ${money(funds)} set aside. Record the extra money, or check the expenses.`,
      stage: null,
      text: {
        title: { key: "track.alert.overspent.title" },
        detail: [
          {
            key: "track.alert.overspent.detail",
            vars: { spent: money(spent), funds: money(funds) },
          },
        ],
      },
    });
  if (unassignedSpent > 0 && unassignedSpent > contingency)
    alerts.push({
      id: "unassigned",
      severity: "low",
      title: "Some spending has no stage and has used up the contingency",
      detail: `${money(unassignedSpent)} is recorded without a stage. Put each expense in its stage to see where the money goes.`,
      stage: null,
      text: {
        title: { key: "track.alert.unassigned.title" },
        detail: [
          {
            key: "track.alert.unassigned.detail",
            vars: { amount: money(unassignedSpent) },
          },
        ],
      },
    });
  const unreceiptedShare = spent > 0 ? unreceipted / spent : 0;
  if (spent > 0 && unreceiptedShare > 0.2)
    alerts.push({
      id: "receipts",
      severity: "low",
      title: `${Math.round(unreceiptedShare * 100)}% of the money spent has no receipt`,
      detail:
        "A receipt for every payment is your proof if a supplier or contractor disputes what was paid.",
      stage: null,
      text: {
        title: {
          key: "track.alert.receipts.title",
          vars: { pct: Math.round(unreceiptedShare * 100) },
        },
        detail: [{ key: "track.alert.receipts.detail" }],
      },
    });
  const future = tracker.expenses.filter((expense) => expense.date > today);
  if (future.length)
    alerts.push({
      id: "future",
      severity: "low",
      title: `${future.length} expense${future.length === 1 ? " is" : "s are"} dated in the future`,
      detail: "Check the dates: a future date is usually a typing slip.",
      stage: null,
      text: {
        title: { key: "track.alert.future.title", count: future.length },
        detail: [{ key: "track.alert.future.detail" }],
      },
    });
  const order = { high: 0, medium: 1, low: 2 } as const;
  alerts.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    stages,
    budget: round2(budget),
    spent: round2(spent),
    unassignedSpent: round2(unassignedSpent),
    contingencyLeft: round2(contingencyLeft),
    progress: round2(progress),
    forecast: round2(forecast),
    overrun: round2(forecast - budget),
    funds: round2(funds),
    fundsLeft: round2(fundsLeft),
    fundingGap: round2(fundingGap),
    monthlyBurn: round2(monthlyBurn),
    runwayMonths: runwayMonths === null ? null : round2(runwayMonths),
    unreceiptedShare,
    byKind: {
      material: round2(byKind.material),
      labour: round2(byKind.labour),
      plant: round2(byKind.plant),
      fees: round2(byKind.fees),
    },
    alerts,
  };
}

// ── Reading a stored tracker back safely ──

const METHODS = ["cash", "transfer", "pos", "cheque", "other"] as const;
const KINDS = ["material", "labour", "plant", "fees"] as const;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseTracker(value: unknown): BuildTracker | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<BuildTracker>;
  if (
    data.version !== 1 ||
    typeof data.id !== "string" ||
    !Array.isArray(data.stages)
  )
    return null;
  const stages = data.stages
    .filter((stage) => stage && isBuildStage(stage.stage))
    .map((stage) => ({
      stage: stage.stage,
      label: String(stage.label || BUILD_STAGE_LABELS[stage.stage]),
      budget: Math.max(0, finite(stage.budget)),
      progress: clamp(finite(stage.progress), 0, 100),
    }));
  const expenses = (Array.isArray(data.expenses) ? data.expenses : [])
    .filter(
      (e) =>
        e &&
        typeof e.id === "string" &&
        DATE.test(String(e.date)) &&
        finite(e.amount) > 0,
    )
    .map((e) => ({
      id: e.id,
      date: e.date,
      stage: isBuildStage(e.stage) ? e.stage : null,
      description: String(e.description ?? ""),
      amount: finite(e.amount),
      kind: (KINDS as readonly string[]).includes(e.kind) ? e.kind : "material",
      paidTo: String(e.paidTo ?? ""),
      method: (METHODS as readonly string[]).includes(e.method)
        ? e.method
        : "other",
      receipt:
        e.receipt && typeof e.receipt.name === "string"
          ? {
              name: e.receipt.name,
              type: String(e.receipt.type ?? ""),
              ...(typeof e.receipt.path === "string"
                ? { path: e.receipt.path }
                : {}),
              ...(typeof e.receipt.dataUrl === "string" &&
              e.receipt.dataUrl.startsWith("data:")
                ? { dataUrl: e.receipt.dataUrl }
                : {}),
            }
          : null,
    })) as TrackerExpense[];
  const funding = (Array.isArray(data.funding) ? data.funding : [])
    .filter(
      (f) =>
        f &&
        typeof f.id === "string" &&
        DATE.test(String(f.date)) &&
        finite(f.amount) > 0,
    )
    .map((f) => ({
      id: f.id,
      date: f.date,
      amount: finite(f.amount),
      source: String(f.source ?? ""),
    }));
  const kind = data.budgetSource?.kind;
  return {
    version: 1,
    id: data.id,
    name: String(data.name || "My build"),
    currencyCode: String(data.currencyCode || "NGN").toUpperCase(),
    marketCode: String(data.marketCode || "NG").toUpperCase(),
    createdAt: String(data.createdAt || new Date(0).toISOString()),
    updatedAt: String(
      data.updatedAt || data.createdAt || new Date(0).toISOString(),
    ),
    budgetSource: {
      kind: kind === "estimate" || kind === "quote" ? kind : "manual",
      label: String(data.budgetSource?.label ?? "Budget entered by hand"),
    },
    stages,
    contingency: Math.max(0, finite(data.contingency)),
    funding,
    expenses,
  };
}

/** Spreadsheet of the expenses, for the owner's records or a family member abroad. */
export function trackerCsv(tracker: BuildTracker): string {
  const cell = (value: string | number) => {
    const text = String(value);
    // A leading = + - @ would run as a formula in a spreadsheet.
    const safe =
      /^[=+\-@]/.test(text) && typeof value === "string" ? `'${text}` : text;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const rows = [
    [
      "Date",
      "Stage",
      "Description",
      "Kind",
      "Paid to",
      "Method",
      `Amount (${tracker.currencyCode})`,
      "Receipt",
    ],
    ...[...tracker.expenses]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => [
        e.date,
        e.stage ? BUILD_STAGE_LABELS[e.stage] : "No stage",
        e.description,
        e.kind,
        e.paidTo,
        e.method,
        e.amount,
        e.receipt ? e.receipt.name : "",
      ]),
  ];
  return rows.map((row) => row.map(cell).join(",")).join("\n");
}
