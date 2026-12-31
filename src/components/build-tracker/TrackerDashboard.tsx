/**
 * One build: where the money stands, what needs attention, each stage's
 * budget against what is paid and how far the work has got, and the payment
 * and funding records with their receipts.
 */
import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { showDate } from "@/lib/build-tracker/show-date";
import {
  isoDate,
  newId,
  summarizeTracker,
  trackerCsv,
  type BuildTracker,
  type ReceiptRef,
  type TrackerExpense,
} from "@/lib/build-tracker/build-tracker";
import {
  BUILD_STAGES,
  BUILD_STAGE_LABELS,
  isBuildStage,
  type BuildStage,
  type CostKind,
} from "@/lib/quote-audit/build-stages";
import { readAmount } from "@/lib/build-tracker/read-amount";
import AmountInput from "./AmountInput";
import { useLanguage } from "@/lib/i18n";
import {
  trackAlertPhrase,
  trackCount,
  trackSourceLabel,
  trackStage,
  trackText,
} from "@/lib/build-tracker/track-text";

export interface ReceiptHandlers {
  attach: (file: File) => Promise<ReceiptRef>;
  open: (receipt: ReceiptRef) => Promise<string>;
  discard: (receipt: ReceiptRef) => Promise<void>;
}

interface Props {
  tracker: BuildTracker;
  onChange: (tracker: BuildTracker) => void;
  /**
   * A change typed into a budget box or dragged on a progress slider: shown at
   * once, saved after a short pause. Falls back to `onChange`.
   */
  onTyping?: (tracker: BuildTracker) => void;
  onDelete: () => void;
  money: (value: number) => string;
  receipts: ReceiptHandlers;
  today?: string;
}

const HEALTH: Record<string, { label: string; className: string }> = {
  not_started: {
    label: "track.health.not_started",
    className: "bg-muted text-muted-foreground",
  },
  on_track: {
    label: "track.health.on_track",
    className:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  paid_ahead: {
    label: "track.health.paid_ahead",
    className:
      "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300",
  },
  over_budget: {
    label: "track.health.over_budget",
    className: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300",
  },
  done: {
    label: "track.health.done",
    className:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  no_budget: {
    label: "track.health.no_budget",
    className:
      "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300",
  },
};

const ALERT_STYLE: Record<string, string> = {
  high: "border-red-300 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200",
  medium:
    "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
  low: "border-border bg-muted/40 text-foreground",
};

const KIND_LABELS: Record<CostKind, string> = {
  material: "track.kind.material",
  labour: "track.kind.labour",
  plant: "track.kind.plant",
  fees: "track.kind.fees",
};
const METHOD_LABELS: Record<TrackerExpense["method"], string> = {
  cash: "track.method.cash",
  transfer: "track.method.transfer",
  pos: "track.method.pos",
  cheque: "track.method.cheque",
  other: "track.method.other",
};

const emptyExpense = (today: string) => ({
  date: today,
  stage: "",
  description: "",
  amount: "",
  kind: "material" as CostKind,
  paidTo: "",
  method: "transfer" as TrackerExpense["method"],
});

export default function TrackerDashboard({
  tracker,
  onChange,
  onTyping,
  onDelete,
  money,
  receipts,
  today = isoDate(new Date()),
}: Props) {
  const { t } = useLanguage();
  const tt = (key: string, vars?: Record<string, string | number>) =>
    trackText(t, key, vars);
  const stageName = (stage: string, saved?: string) =>
    trackStage(t, stage, saved);
  const summary = useMemo(
    () => summarizeTracker(tracker, today, money),
    [tracker, today, money],
  );
  const [expense, setExpense] = useState(emptyExpense(today));
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [expenseError, setExpenseError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [funding, setFunding] = useState({
    date: today,
    amount: "",
    source: "",
  });
  const [fundingError, setFundingError] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newStage, setNewStage] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const formStart = useRef<HTMLInputElement>(null);
  /** The payment being corrected, or null when recording a new one. */
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId
    ? (tracker.expenses.find((e) => e.id === editingId) ?? null)
    : null;

  const clearForm = (keepFrom = expense) => {
    setExpense({ ...emptyExpense(keepFrom.date), stage: keepFrom.stage });
    setReceiptFile(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const startEdit = (entry: TrackerExpense) => {
    setExpenseError(null);
    setEditingId(entry.id);
    setExpense({
      date: entry.date,
      stage: entry.stage ?? "",
      description: entry.description,
      amount: String(entry.amount),
      kind: entry.kind,
      paidTo: entry.paidTo,
      method: entry.method,
    });
    setReceiptFile(null);
    if (fileInput.current) fileInput.current.value = "";
    formStart.current?.scrollIntoView?.({ block: "center" });
    formStart.current?.focus();
  };

  const cancelEdit = () => {
    setEditingId(null);
    setExpenseError(null);
    clearForm(emptyExpense(today));
  };

  const update = (patch: Partial<BuildTracker>) =>
    onChange({ ...tracker, ...patch });
  const updateTyping = (patch: Partial<BuildTracker>) =>
    (onTyping ?? onChange)({ ...tracker, ...patch });
  const stageOptions = BUILD_STAGES.filter(
    (stage) => !tracker.stages.some((s) => s.stage === stage),
  );

  const addExpense = async () => {
    setExpenseError(null);
    const amount = readAmount(expense.amount);
    if (!expense.description.trim())
      return setExpenseError(tt("track.pay.need_description"));
    if (!amount || amount <= 0)
      return setExpenseError(tt("track.pay.need_amount"));
    if (!expense.date) return setExpenseError(tt("track.pay.need_date"));
    setBusy(true);
    try {
      const previous = editing?.receipt ?? null;
      const receipt = receiptFile
        ? await receipts.attach(receiptFile)
        : previous;
      const entry: TrackerExpense = {
        id: editing?.id ?? newId("e"),
        date: expense.date,
        stage: isBuildStage(expense.stage) ? expense.stage : null,
        description: expense.description.trim(),
        amount,
        kind: expense.kind,
        paidTo: expense.paidTo.trim(),
        method: expense.method,
        receipt,
      };
      if (editing) {
        update({
          expenses: tracker.expenses.map((e) =>
            e.id === editing.id ? entry : e,
          ),
        });
        // A replaced receipt in the account is no longer anyone's proof.
        if (receiptFile && previous?.path)
          await receipts.discard(previous).catch(() => undefined);
        setEditingId(null);
      } else update({ expenses: [entry, ...tracker.expenses] });
      clearForm();
    } catch (caught) {
      setExpenseError(
        caught instanceof Error
          ? caught.message
          : tt("track.pay.attach_failed"),
      );
    } finally {
      setBusy(false);
    }
  };

  const removeExpense = async (entry: TrackerExpense) => {
    if (entry.id === editingId) cancelEdit();
    if (entry.receipt?.path)
      await receipts.discard(entry.receipt).catch(() => undefined);
    update({ expenses: tracker.expenses.filter((e) => e.id !== entry.id) });
  };

  const addFunding = () => {
    setFundingError(null);
    const amount = readAmount(funding.amount);
    if (!amount || amount <= 0)
      return setFundingError(tt("track.fund.need_amount"));
    update({
      funding: [
        {
          id: newId("f"),
          date: funding.date || today,
          amount,
          source: funding.source.trim() || tt("track.fund.default_source"),
        },
        ...tracker.funding,
      ],
    });
    setFunding({ date: today, amount: "", source: "" });
  };

  const openReceipt = async (receipt: ReceiptRef) => {
    setReceiptError(null);
    try {
      const url = await receipts.open(receipt);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (caught) {
      setReceiptError(
        caught instanceof Error ? caught.message : tt("track.pay.open_failed"),
      );
    }
  };

  const downloadCsv = () => {
    const url = URL.createObjectURL(
      new Blob([trackerCsv(tracker)], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${tracker.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "build"}-spending.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const figure = (label: string, value: string, tone = "") => (
    <div className="rounded-xl border border-border bg-card p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`mt-1 text-lg font-semibold ${tone || "text-foreground"}`}>
        {value}
      </dd>
    </div>
  );

  const expensesSorted = [...tracker.expenses].sort((a, b) =>
    b.date.localeCompare(a.date),
  );

  return (
    <div className="space-y-6">
      <section aria-labelledby="money-now">
        <h2 id="money-now" className="sr-only">
          {tt("track.money_now")}
        </h2>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {figure(tt("track.fig.budget"), money(summary.budget))}
          {figure(tt("track.fig.spent"), money(summary.spent))}
          {figure(
            tt("track.fig.work_done"),
            `${Math.round(summary.progress)}%`,
          )}
          {figure(
            tt("track.fig.forecast"),
            money(summary.forecast),
            summary.overrun > 0
              ? "text-red-700 dark:text-red-300"
              : "text-emerald-700 dark:text-emerald-300",
          )}
          {figure(tt("track.fig.funds"), money(summary.funds))}
          {figure(
            tt("track.fig.funds_left"),
            money(summary.fundsLeft),
            summary.fundsLeft < 0 ? "text-red-700 dark:text-red-300" : "",
          )}
          {figure(
            tt("track.fig.gap"),
            money(summary.fundingGap),
            summary.fundingGap > 0 ? "text-red-700 dark:text-red-300" : "",
          )}
          {figure(
            tt("track.fig.runway"),
            summary.runwayMonths === null
              ? "—"
              : summary.runwayMonths < 1
                ? tt("track.runway.under_one")
                : trackCount(
                    t,
                    "track.runway.months",
                    Math.floor(summary.runwayMonths),
                  ),
          )}
        </dl>
        <div className="mt-3">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>
              {tt("track.bar.spent", {
                pct:
                  summary.budget > 0
                    ? Math.round((summary.spent / summary.budget) * 100)
                    : 0,
              })}
            </span>
            <span>
              {tt("track.bar.work", { pct: Math.round(summary.progress) })}
            </span>
          </div>
          <div
            className="mt-1 h-2 overflow-hidden rounded-full bg-muted"
            aria-hidden
          >
            <div
              className="h-full bg-primary"
              style={{
                width: `${Math.min(100, summary.budget > 0 ? (summary.spent / summary.budget) * 100 : 0)}%`,
              }}
            />
          </div>
          <div
            className="mt-1 h-2 overflow-hidden rounded-full bg-muted"
            aria-hidden
          >
            <div
              className="h-full bg-emerald-500"
              style={{ width: `${Math.min(100, summary.progress)}%` }}
            />
          </div>
        </div>
        {summary.funds === 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            {tt("track.funds_hint")}
          </p>
        )}
      </section>

      <section aria-labelledby="attention">
        <h2 id="attention" className="text-base font-semibold text-foreground">
          {summary.alerts.length
            ? tt("track.attention", { n: summary.alerts.length })
            : tt("track.attention_none")}
        </h2>
        {summary.alerts.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">
            {tracker.expenses.length
              ? tt("track.in_step")
              : tt("track.first_payment")}
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {summary.alerts.map((alert) => {
              const named = alert.stage
                ? stageName(
                    alert.stage,
                    tracker.stages.find((s) => s.stage === alert.stage)?.label,
                  )
                : "";
              return (
                <li
                  key={alert.id}
                  className={`rounded-lg border p-3 text-sm ${ALERT_STYLE[alert.severity]}`}
                >
                  <p className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />{" "}
                    {trackAlertPhrase(t, alert.text.title, named)}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed">
                    {alert.text.detail
                      .map((phrase) => trackAlertPhrase(t, phrase, named))
                      .join(" ")}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="stages"
        className="overflow-x-auto rounded-xl border border-border bg-card p-5"
      >
        <h2 id="stages" className="text-base font-semibold text-foreground">
          {tt("track.stages")}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {tt("track.stages_intro", {
            source: trackSourceLabel(t, tracker.budgetSource.label),
          })}
        </p>
        <table className="mt-3 w-full min-w-[640px] text-left text-sm">
          <caption className="sr-only">{tt("track.stages_caption")}</caption>
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="py-1.5 font-medium">
                {tt("track.col.stage")}
              </th>
              <th scope="col" className="py-1.5 font-medium">
                {tt("track.col.budget")}
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                {tt("track.col.spent")}
              </th>
              <th scope="col" className="py-1.5 font-medium">
                {tt("track.col.work_done")}
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                {tt("track.col.status")}
              </th>
            </tr>
          </thead>
          <tbody>
            {summary.stages.map((stage) => {
              const tracked = tracker.stages.find(
                (s) => s.stage === stage.stage,
              );
              const label = stageName(stage.stage, stage.label);
              return (
                <tr
                  key={stage.stage}
                  className="border-t border-border align-middle"
                >
                  <th
                    scope="row"
                    className="py-2 pr-2 font-medium text-foreground"
                  >
                    {label}
                  </th>
                  <td className="py-2 pr-2">
                    <AmountInput
                      aria-label={tt("track.stage_budget", { stage: label })}
                      className="input-field w-32"
                      value={tracked ? tracked.budget : 0}
                      blankWhenZero={!tracked}
                      placeholder="0"
                      onValue={(budget) => {
                        updateTyping({
                          stages: tracked
                            ? tracker.stages.map((s) =>
                                s.stage === stage.stage ? { ...s, budget } : s,
                              )
                            : [
                                ...tracker.stages,
                                {
                                  stage: stage.stage,
                                  label: stage.label,
                                  budget,
                                  progress: 0,
                                },
                              ],
                        });
                      }}
                    />
                  </td>
                  <td className="py-2 pr-2 text-right">{money(stage.spent)}</td>
                  <td className="py-2 pr-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        aria-label={tt("track.stage_work_done", {
                          stage: label,
                        })}
                        value={stage.progress}
                        onChange={(event) => {
                          const progress = Number(event.target.value);
                          updateTyping({
                            stages: tracked
                              ? tracker.stages.map((s) =>
                                  s.stage === stage.stage
                                    ? { ...s, progress }
                                    : s,
                                )
                              : [
                                  ...tracker.stages,
                                  {
                                    stage: stage.stage,
                                    label: stage.label,
                                    budget: 0,
                                    progress,
                                  },
                                ],
                          });
                        }}
                      />
                      <span className="w-10 text-xs">{stage.progress}%</span>
                    </div>
                  </td>
                  <td className="py-2 text-right">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${HEALTH[stage.health]?.className ?? ""}`}
                    >
                      {HEALTH[stage.health]
                        ? tt(HEALTH[stage.health].label)
                        : stage.health}
                    </span>
                  </td>
                </tr>
              );
            })}
            <tr className="border-t border-border">
              <th scope="row" className="py-2 pr-2 font-medium text-foreground">
                {tt("track.contingency")}
              </th>
              <td className="py-2 pr-2">
                <AmountInput
                  aria-label={tt("track.contingency_budget")}
                  className="input-field w-32"
                  value={tracker.contingency}
                  onValue={(contingency) => updateTyping({ contingency })}
                />
              </td>
              <td className="py-2 pr-2 text-right">
                {money(summary.unassignedSpent)}
              </td>
              <td className="py-2 text-xs text-muted-foreground" colSpan={2}>
                {tt("track.contingency_left", {
                  amount: money(summary.contingencyLeft),
                })}
              </td>
            </tr>
          </tbody>
        </table>
        {stageOptions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="block text-xs font-medium text-muted-foreground">
              {tt("track.add_stage_label")}
              <select
                className="input-field mt-1"
                value={newStage}
                onChange={(event) => setNewStage(event.target.value)}
              >
                <option value="">{tt("track.pick_stage")}</option>
                {stageOptions.map((stage) => (
                  <option key={stage} value={stage}>
                    {stageName(stage)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={!newStage}
              onClick={() => {
                if (!isBuildStage(newStage)) return;
                update({
                  stages: [
                    ...tracker.stages,
                    {
                      stage: newStage,
                      label: BUILD_STAGE_LABELS[newStage],
                      budget: 0,
                      progress: 0,
                    },
                  ],
                });
                setNewStage("");
              }}
              className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
            >
              {tt("track.add_stage")}
            </button>
          </div>
        )}
      </section>

      <section
        aria-labelledby="record-payment"
        className="rounded-xl border border-border bg-card p-5"
      >
        <h2
          id="record-payment"
          className="text-base font-semibold text-foreground"
        >
          {editing ? tt("track.pay.correct") : tt("track.pay.record")}
        </h2>
        {editing && (
          <p className="mt-1 text-xs text-muted-foreground">
            {tt("track.pay.changing", { name: editing.description })}{" "}
            {editing.receipt
              ? tt("track.pay.keeps_receipt")
              : tt("track.pay.no_receipt_yet")}
          </p>
        )}
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.pay.for")}
            <input
              ref={formStart}
              type="text"
              className="input-field mt-1 w-full"
              placeholder={tt("track.pay.for_placeholder")}
              value={expense.description}
              onChange={(e) =>
                setExpense({ ...expense, description: e.target.value })
              }
            />
          </label>
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.pay.amount")}
            <input
              type="text"
              inputMode="decimal"
              className="input-field mt-1 w-full"
              placeholder="0"
              value={expense.amount}
              onChange={(e) =>
                setExpense({ ...expense, amount: e.target.value })
              }
            />
          </label>
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.pay.date")}
            <input
              type="date"
              className="input-field mt-1 w-full"
              value={expense.date}
              onChange={(e) => setExpense({ ...expense, date: e.target.value })}
            />
          </label>
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.pay.stage")}
            <select
              className="input-field mt-1 w-full"
              value={expense.stage}
              onChange={(e) =>
                setExpense({ ...expense, stage: e.target.value })
              }
            >
              <option value="">{tt("track.pay.no_stage_option")}</option>
              {BUILD_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stageName(stage)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.pay.type")}
            <select
              className="input-field mt-1 w-full"
              value={expense.kind}
              onChange={(e) =>
                setExpense({ ...expense, kind: e.target.value as CostKind })
              }
            >
              {(Object.keys(KIND_LABELS) as CostKind[]).map((kind) => (
                <option key={kind} value={kind}>
                  {tt(KIND_LABELS[kind])}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.pay.paid_to")}
            <input
              type="text"
              className="input-field mt-1 w-full"
              placeholder={tt("track.pay.paid_to_placeholder")}
              value={expense.paidTo}
              onChange={(e) =>
                setExpense({ ...expense, paidTo: e.target.value })
              }
            />
          </label>
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.pay.how")}
            <select
              className="input-field mt-1 w-full"
              value={expense.method}
              onChange={(e) =>
                setExpense({
                  ...expense,
                  method: e.target.value as TrackerExpense["method"],
                })
              }
            >
              {(Object.keys(METHOD_LABELS) as TrackerExpense["method"][]).map(
                (method) => (
                  <option key={method} value={method}>
                    {tt(METHOD_LABELS[method])}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="block text-xs font-medium text-muted-foreground sm:col-span-2">
            {tt("track.pay.receipt")}
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
              className="mt-1 block w-full text-xs"
              onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        {expenseError && (
          <p
            role="alert"
            className="mt-3 text-sm text-red-700 dark:text-red-300"
          >
            {expenseError}
          </p>
        )}
        <button
          type="button"
          onClick={() => void addExpense()}
          disabled={busy}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {editing ? (
            <>{busy ? tt("track.saving") : tt("track.pay.save_changes")}</>
          ) : (
            <>
              <Plus className="h-4 w-4" />{" "}
              {busy ? tt("track.saving") : tt("track.pay.add")}
            </>
          )}
        </button>
        {editing && (
          <button
            type="button"
            onClick={cancelEdit}
            disabled={busy}
            className="ml-2 mt-4 inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
          >
            {tt("track.cancel")}
          </button>
        )}
      </section>

      <section
        aria-labelledby="payments"
        className="rounded-xl border border-border bg-card p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="payments" className="text-base font-semibold text-foreground">
            {tt("track.payments", { n: tracker.expenses.length })}
          </h2>
          {tracker.expenses.length > 0 && (
            <button
              type="button"
              onClick={downloadCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
            >
              <Download className="h-3.5 w-3.5" /> {tt("track.download_csv")}
            </button>
          )}
        </div>
        {receiptError && (
          <p
            role="alert"
            className="mt-2 text-xs text-red-700 dark:text-red-300"
          >
            {receiptError}
          </p>
        )}
        {tracker.expenses.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {tt("track.no_payments")}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {expensesSorted.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center gap-3 py-2.5 text-sm"
              >
                <time
                  dateTime={entry.date}
                  className="w-24 shrink-0 text-xs text-muted-foreground"
                >
                  {showDate(entry.date)}
                </time>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">
                    {entry.description}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {entry.stage
                      ? stageName(
                          entry.stage,
                          BUILD_STAGE_LABELS[entry.stage as BuildStage],
                        )
                      : tt("track.no_stage")}{" "}
                    · {tt(KIND_LABELS[entry.kind])}
                    {entry.paidTo ? ` · ${entry.paidTo}` : ""} ·{" "}
                    {tt(METHOD_LABELS[entry.method])}
                  </span>
                </span>
                <span className="font-semibold text-foreground">
                  {money(entry.amount)}
                </span>
                {entry.receipt ? (
                  <button
                    type="button"
                    onClick={() => void openReceipt(entry.receipt!)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <Paperclip className="h-3.5 w-3.5" /> {tt("track.receipt")}
                  </button>
                ) : (
                  <span className="text-xs text-amber-700 dark:text-amber-300">
                    {tt("track.no_receipt")}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => startEdit(entry)}
                  aria-label={tt("track.edit_payment", {
                    name: entry.description,
                  })}
                  aria-pressed={entry.id === editingId}
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void removeExpense(entry)}
                  aria-label={tt("track.delete_payment", {
                    name: entry.description,
                  })}
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="funding"
        className="rounded-xl border border-border bg-card p-5"
      >
        <h2 id="funding" className="text-base font-semibold text-foreground">
          {tt("track.fund.title")}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {tt("track.fund.intro")}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.fund.amount")}
            <input
              type="text"
              inputMode="decimal"
              className="input-field mt-1 w-full"
              value={funding.amount}
              onChange={(e) =>
                setFunding({ ...funding, amount: e.target.value })
              }
            />
          </label>
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.fund.from")}
            <input
              type="text"
              className="input-field mt-1 w-full"
              placeholder={tt("track.fund.from_placeholder")}
              value={funding.source}
              onChange={(e) =>
                setFunding({ ...funding, source: e.target.value })
              }
            />
          </label>
          <label className="block text-xs font-medium text-muted-foreground">
            {tt("track.fund.date")}
            <input
              type="date"
              className="input-field mt-1 w-full"
              value={funding.date}
              onChange={(e) => setFunding({ ...funding, date: e.target.value })}
            />
          </label>
        </div>
        {fundingError && (
          <p
            role="alert"
            className="mt-2 text-sm text-red-700 dark:text-red-300"
          >
            {fundingError}
          </p>
        )}
        <button
          type="button"
          onClick={addFunding}
          className="mt-3 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
        >
          {tt("track.fund.add")}
        </button>
        {tracker.funding.length > 0 && (
          <ul className="mt-3 divide-y divide-border text-sm">
            {tracker.funding.map((entry) => (
              <li key={entry.id} className="flex items-center gap-3 py-2">
                <time
                  dateTime={entry.date}
                  className="w-24 text-xs text-muted-foreground"
                >
                  {showDate(entry.date)}
                </time>
                <span className="flex-1 text-foreground">{entry.source}</span>
                <span className="font-semibold text-foreground">
                  {money(entry.amount)}
                </span>
                <button
                  type="button"
                  aria-label={tt("track.fund.delete", { name: entry.source })}
                  onClick={() =>
                    update({
                      funding: tracker.funding.filter((f) => f.id !== entry.id),
                    })
                  }
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        {confirmDelete ? (
          <>
            <p className="text-sm text-foreground">
              {tt("track.delete.confirm", { name: tracker.name })}
            </p>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
            >
              {tt("track.delete.for_good")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
            >
              {tt("track.delete.keep")}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="text-xs font-semibold text-red-700 hover:underline dark:text-red-300"
          >
            {tt("track.delete.start")}
          </button>
        )}
      </section>
    </div>
  );
}
