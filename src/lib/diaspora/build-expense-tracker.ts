/**
 * Lightweight Build Expense Tracker for Diaspora Construction Sponsors.
 *
 * Tracks disbursements (in USD, GBP, EUR, CAD, etc.) against local construction site
 * expenditures (NGN, KES, GHS, etc.) mapped directly to standardized FRELUX BOQ categories.
 * Supports receipt photo uploads, variance reconciliation, and un-receipted fund alerts.
 */

export const BOQ_CATEGORIES = [
  "Preliminaries & Approvals",
  "Substructure & Foundation",
  "Framing & Superstructure",
  "Masonry & Blockwork",
  "Roofing & Carpentry",
  "Plumbing & Electrical (MEP)",
  "Plastering, Screed & Paint",
  "Doors, Windows & Glazing",
  "External Works & Fence",
  "Contingency & Logistics",
] as const;

export type BoqCategory = (typeof BOQ_CATEGORIES)[number];

export type PaymentRail =
  | "Wire Transfer"
  | "Direct Bank Transfer"
  | "Bitcoin / Lightning"
  | "Cash on Site"
  | "Card";

export type DisbursementStatus =
  "disbursed" | "receipt_attached" | "pending_receipt" | "flagged";

export interface ReceiptAttachment {
  id: string;
  name: string;
  url: string;
  uploadedAt: string;
  sizeBytes?: number;
}

export interface ExpenseDisbursement {
  id: string;
  date: string;
  title: string;
  sponsorCurrency: string;
  sponsorAmount: number;
  localCurrency: string;
  localAmount: number;
  fxRate: number;
  boqCategory: BoqCategory;
  vendorName: string;
  paymentRail: PaymentRail;
  receiptPhotos: ReceiptAttachment[];
  status: DisbursementStatus;
  notes?: string;
}

export interface BoqCategoryBudget {
  category: BoqCategory;
  allocatedLocal: number;
}

export interface BuildExpenseSummary {
  totalBudgetLocal: number;
  totalBudgetSponsor: number;
  totalDisbursedSponsor: number;
  totalDisbursedLocal: number;
  totalVerifiedWithReceiptsLocal: number;
  totalPendingReceiptsLocal: number;
  unreceiptedCount: number;
  varianceLocal: number;
  effectiveAverageFxRate: number;
  categoryBreakdown: Array<{
    category: BoqCategory;
    budgetLocal: number;
    spentLocal: number;
    balanceLocal: number;
    receiptsCount: number;
    status: "on_track" | "warning" | "exceeded";
    percentUsed: number;
  }>;
}

export const DEFAULT_DIASPORA_BUDGET: Record<BoqCategory, number> = {
  "Preliminaries & Approvals": 2500000,
  "Substructure & Foundation": 12000000,
  "Framing & Superstructure": 15000000,
  "Masonry & Blockwork": 8500000,
  "Roofing & Carpentry": 9500000,
  "Plumbing & Electrical (MEP)": 7500000,
  "Plastering, Screed & Paint": 6000000,
  "Doors, Windows & Glazing": 6500000,
  "External Works & Fence": 4500000,
  "Contingency & Logistics": 3000000,
};

export const INITIAL_DEMO_EXPENSES: ExpenseDisbursement[] = [
  {
    id: "exp-001",
    date: "2026-09-15",
    title: "Site clearance, perimeter survey & town planning approval",
    sponsorCurrency: "USD",
    sponsorAmount: 1600,
    localCurrency: "NGN",
    localAmount: 2400000,
    fxRate: 1500,
    boqCategory: "Preliminaries & Approvals",
    vendorName: "Surveyor Alabi & LGA Planning Office",
    paymentRail: "Direct Bank Transfer",
    receiptPhotos: [
      {
        id: "rcpt-1",
        name: "LGA_Clearance_Receipt_2026.jpg",
        url: "/demo/receipt-sample-1.jpg",
        uploadedAt: "2026-09-16",
        sizeBytes: 240500,
      },
    ],
    status: "receipt_attached",
    notes: "Site coordinates officially stamped and marked.",
  },
  {
    id: "exp-002",
    date: "2026-09-28",
    title: "Excavation, 600 bags Dangote cement & 16mm rebar delivery",
    sponsorCurrency: "USD",
    sponsorAmount: 5800,
    localCurrency: "NGN",
    localAmount: 8700000,
    fxRate: 1500,
    boqCategory: "Substructure & Foundation",
    vendorName: "Lekki Central Building Materials Depot",
    paymentRail: "Wire Transfer",
    receiptPhotos: [
      {
        id: "rcpt-2",
        name: "Dangote_Cement_Waybill_600bags.jpg",
        url: "/demo/receipt-sample-2.jpg",
        uploadedAt: "2026-09-29",
        sizeBytes: 310200,
      },
      {
        id: "rcpt-3",
        name: "TMT_Iron_Rods_Invoice.jpg",
        url: "/demo/receipt-sample-3.jpg",
        uploadedAt: "2026-09-29",
        sizeBytes: 198000,
      },
    ],
    status: "receipt_attached",
    notes: "Signed delivery note verified by site engineer.",
  },
  {
    id: "exp-003",
    date: "2026-10-12",
    title: "10 tippers of 30-ton sharp sand & granite delivery",
    sponsorCurrency: "USD",
    sponsorAmount: 2100,
    localCurrency: "NGN",
    localAmount: 3150000,
    fxRate: 1500,
    boqCategory: "Substructure & Foundation",
    vendorName: "Ajah Quarry & Haulage Ltd",
    paymentRail: "Bitcoin / Lightning",
    receiptPhotos: [],
    status: "pending_receipt",
    notes:
      "Awaiting quarry ticket and weighbridge slip upload from site supervisor.",
  },
];

export function calculateBuildExpenseSummary(
  expenses: ExpenseDisbursement[],
  budgetMap: Record<BoqCategory, number> = DEFAULT_DIASPORA_BUDGET,
  defaultSponsorFx = 1500,
): BuildExpenseSummary {
  let totalDisbursedSponsor = 0;
  let totalDisbursedLocal = 0;
  let totalVerifiedWithReceiptsLocal = 0;
  let totalPendingReceiptsLocal = 0;
  let unreceiptedCount = 0;

  const spentByCategory: Record<
    BoqCategory,
    { spent: number; receipts: number }
  > = {
    "Preliminaries & Approvals": { spent: 0, receipts: 0 },
    "Substructure & Foundation": { spent: 0, receipts: 0 },
    "Framing & Superstructure": { spent: 0, receipts: 0 },
    "Masonry & Blockwork": { spent: 0, receipts: 0 },
    "Roofing & Carpentry": { spent: 0, receipts: 0 },
    "Plumbing & Electrical (MEP)": { spent: 0, receipts: 0 },
    "Plastering, Screed & Paint": { spent: 0, receipts: 0 },
    "Doors, Windows & Glazing": { spent: 0, receipts: 0 },
    "External Works & Fence": { spent: 0, receipts: 0 },
    "Contingency & Logistics": { spent: 0, receipts: 0 },
  };

  for (const exp of expenses) {
    totalDisbursedSponsor += exp.sponsorAmount;
    totalDisbursedLocal += exp.localAmount;

    if (exp.receiptPhotos && exp.receiptPhotos.length > 0) {
      totalVerifiedWithReceiptsLocal += exp.localAmount;
    } else {
      totalPendingReceiptsLocal += exp.localAmount;
      unreceiptedCount += 1;
    }

    if (spentByCategory[exp.boqCategory]) {
      spentByCategory[exp.boqCategory].spent += exp.localAmount;
      spentByCategory[exp.boqCategory].receipts += exp.receiptPhotos.length;
    }
  }

  let totalBudgetLocal = 0;
  for (const cat of BOQ_CATEGORIES) {
    totalBudgetLocal += budgetMap[cat] ?? 0;
  }

  const effectiveAverageFxRate =
    totalDisbursedSponsor > 0
      ? totalDisbursedLocal / totalDisbursedSponsor
      : defaultSponsorFx;

  const totalBudgetSponsor =
    effectiveAverageFxRate > 0 ? totalBudgetLocal / effectiveAverageFxRate : 0;

  const varianceLocal = totalBudgetLocal - totalDisbursedLocal;

  const categoryBreakdown = BOQ_CATEGORIES.map((cat) => {
    const budget = budgetMap[cat] ?? 0;
    const spent = spentByCategory[cat]?.spent ?? 0;
    const balance = budget - spent;
    const percentUsed = budget > 0 ? (spent / budget) * 100 : 0;

    let status: "on_track" | "warning" | "exceeded" = "on_track";
    if (percentUsed > 100) status = "exceeded";
    else if (percentUsed > 85) status = "warning";

    return {
      category: cat,
      budgetLocal: budget,
      spentLocal: spent,
      balanceLocal: balance,
      receiptsCount: spentByCategory[cat]?.receipts ?? 0,
      status,
      percentUsed: Math.round(percentUsed * 10) / 10,
    };
  });

  return {
    totalBudgetLocal,
    totalBudgetSponsor,
    totalDisbursedSponsor,
    totalDisbursedLocal,
    totalVerifiedWithReceiptsLocal,
    totalPendingReceiptsLocal,
    unreceiptedCount,
    varianceLocal,
    // Six significant figures, not two decimals: NGN funding a Ghana site
    // runs near GHS/NGN 0.0095, which two decimals would print as 0.01.
    effectiveAverageFxRate: Number(effectiveAverageFxRate.toPrecision(6)),
    categoryBreakdown,
  };
}

export function exportExpensesToCsv(
  expenses: ExpenseDisbursement[],
  summary: BuildExpenseSummary,
): string {
  const headers = [
    "Date",
    "Expense / Item",
    "BOQ Category",
    "Vendor / Contractor",
    "Sponsor Amount",
    "Sponsor Currency",
    "Local Amount",
    "Local Currency",
    "FX Rate",
    "Payment Rail",
    "Status",
    "Receipt Count",
    "Notes",
  ];

  // Free text is quoted, and a leading = + - @ is neutralised so a title such
  // as "=HYPERLINK(...)" opens in a spreadsheet as text, not as a formula.
  const text = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = expenses.map((e) => [
    `"${e.date}"`,
    text(e.title),
    `"${e.boqCategory}"`,
    text(e.vendorName),
    e.sponsorAmount.toFixed(2),
    e.sponsorCurrency,
    e.localAmount.toFixed(2),
    e.localCurrency,
    // Unrounded: a rate such as GHS/NGN 0.0095 would otherwise export as 0.01.
    String(e.fxRate),
    `"${e.paymentRail}"`,
    `"${e.status}"`,
    e.receiptPhotos.length,
    text(e.notes ?? ""),
  ]);

  const summaryRows = [
    [],
    ["SUMMARY RECONCILIATION"],
    ["Total Budget (Local)", summary.totalBudgetLocal.toFixed(2)],
    ["Total Disbursed (Local)", summary.totalDisbursedLocal.toFixed(2)],
    ["Total Disbursed (Sponsor)", summary.totalDisbursedSponsor.toFixed(2)],
    [
      "Amount with receipt attachments (not independently verified)",
      summary.totalVerifiedWithReceiptsLocal.toFixed(2),
    ],
    ["Pending Receipts", summary.totalPendingReceiptsLocal.toFixed(2)],
    ["Un-receipted Items", summary.unreceiptedCount],
    ["Budget Variance", summary.varianceLocal.toFixed(2)],
  ];

  return [
    headers.join(","),
    ...rows.map((r) => r.join(",")),
    ...summaryRows.map((r) => r.join(",")),
  ].join("\n");
}

const STORAGE_KEY = "frelux_diaspora_expense_tracker_v1";

export function emptyExpenseBudgets(): Record<BoqCategory, number> {
  return Object.fromEntries(
    BOQ_CATEGORIES.map((category) => [category, 0]),
  ) as Record<BoqCategory, number>;
}

function storageKey(marketCode: string): string {
  // Keep the original key for Nigeria so existing locally saved records remain available.
  return marketCode.toUpperCase() === "NG"
    ? STORAGE_KEY
    : `${STORAGE_KEY}_${marketCode.toUpperCase()}`;
}

export function loadSavedExpenses(marketCode = "NG"): {
  expenses: ExpenseDisbursement[];
  budgets: Record<BoqCategory, number>;
} {
  const fallbackBudgets =
    marketCode.toUpperCase() === "NG"
      ? DEFAULT_DIASPORA_BUDGET
      : emptyExpenseBudgets();
  const fallback = {
    expenses: [] as ExpenseDisbursement[],
    budgets: fallbackBudgets,
  };
  if (typeof window === "undefined" || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(storageKey(marketCode));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      budgets: parsed.budgets || fallbackBudgets,
    };
  } catch {
    return fallback;
  }
}

export function saveExpensesToStorage(
  expenses: ExpenseDisbursement[],
  budgets: Record<BoqCategory, number>,
  marketCode = "NG",
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      storageKey(marketCode),
      JSON.stringify({
        expenses,
        budgets,
        lastUpdated: new Date().toISOString(),
      }),
    );
  } catch {
    // quota exceeded or private mode
  }
}
