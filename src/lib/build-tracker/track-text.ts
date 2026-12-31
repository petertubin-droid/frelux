/**
 * Track My Build's own wording. Every phrase is looked up under a `track.*`
 * key, so a language gets a written translation instead of the page
 * translator's word-for-word guess ("Beginnen Sie mit der Verfolgung"), and a
 * translation can't borrow a same-spelled word from elsewhere on the site.
 *
 * `{name}` placeholders are filled after lookup. Counted phrases have a
 * `.one` and an `.other` form.
 */
import {
  BUILD_STAGE_LABELS,
  isBuildStage,
} from "@/lib/quote-audit/build-stages";

export const TRACK_EN: Record<string, string> = {
  // Page
  "track.saved_account": "Saved to your account, with receipts kept private",
  "track.saved_device": "Saved on this device only.",
  "track.sign_in": "Sign in",
  "track.sign_in_tail": "to keep it safe and open it on any device.",
  "track.saving": "Saving…",
  "track.saved": "Saved",
  "track.build": "Build",
  "track.track_another": "Track another build",
  "track.device_builds.one":
    "{n} build is saved on this device but not in your account.",
  "track.device_builds.other":
    "{n} builds are saved on this device but not in your account.",
  "track.move_into_account": "Move into my account",
  "track.moved.one": "Moved {n} build into your account.",
  "track.moved.other": "Moved {n} builds into your account.",
  "track.loading": "Loading your builds…",
  "track.methodology":
    "Each stage's budget comes from your Frelux estimate, the quote you agreed, or what you typed in. Payments are added up by stage; a payment with no stage comes out of the contingency. You set how much of each stage's work is done. What the finished share of a stage should have cost is its budget times its progress: if more than a tenth of the stage's budget has been paid beyond that, the stage is paid ahead of the work. A stage's expected final cost is what it actually cost once finished; from a quarter done, what has been spent divided by the share done; before that, what has been spent plus the budget for the work still to do. The build's expected cost adds up the stages and the contingency (or the unstaged spending, if more). Money still to find is the expected cost minus the money you recorded as set aside. How long the money lasts is the money left divided by the average monthly spending over the last 90 days.",
  "track.assume.paid_ahead": "Paid ahead",
  "track.assume.paid_ahead_value":
    "More than 10% of a stage's budget paid beyond the work done",
  "track.assume.pace": "Spending pace",
  "track.assume.pace_value": "Average of the last 90 days of payments",
  "track.assume.currency": "Currency",
  "track.assume.currency_value":
    "Every amount stays in the build's own currency",
  "track.assume.privacy": "Privacy",
  "track.assume.privacy_value":
    "Signed in: only you can open your builds and receipts. Signed out: they stay in this browser",

  // Saving and loading
  "track.err.unreachable": "Could not reach your account.",
  "track.err.showing_device": "Showing the builds saved on this device.",
  "track.err.not_saved": "The change could not be saved.",
  "track.err.not_deleted": "The build could not be deleted.",
  "track.err.conflict":
    "This build was changed on another device or tab, so your last change was not saved over it. The latest version is now showing: please record that change again.",
  "track.err.storage_full":
    "This device's storage for Frelux is full, so the last change was not saved. Sign in to keep your build in your account, or remove some receipt photos.",
  "track.err.not_moved.one":
    "{n} build could not be moved and is still on this device. Try again when you are online.",
  "track.err.not_moved.other":
    "{n} builds could not be moved and are still on this device. Try again when you are online.",

  // Starting a build
  "track.new.title": "Start tracking a build",
  "track.new.intro":
    "Set the budget once. Then record each payment as you make it, and how far each stage has got, to see early if money is running ahead of the work or the build is heading over budget.",
  "track.new.name": "Name of the build",
  "track.new.name_placeholder": "My 4-bedroom duplex, Ibeju-Lekki",
  "track.new.basis": "Where the budget comes from",
  "track.new.estimate": "My Frelux estimate",
  "track.new.estimate_detail": "{project}: {total}, {n} stages",
  "track.new.no_estimate":
    "No estimate yet. Get one with the Build-to-Roof estimator or Plan Studio.",
  "track.new.quote": "The contractor's quote I agreed",
  "track.new.no_quote":
    "Check a quote first in the Quote Checker, then send it here.",
  "track.new.manual": "I'll type the budget in",
  "track.new.manual_detail": "Enter what you plan to spend on each stage.",
  "track.new.contingency": "Contingency held back",
  "track.new.contingency_placeholder": "About 10% of the budget",
  "track.new.budget_total": "Budget: {total}",
  "track.new.need_budget": "Enter the budget for at least one stage.",
  "track.new.start": "Start tracking",
  "track.cancel": "Cancel",
  "track.default_name": "My build",
  "track.source.manual": "Budget typed in",
  "track.source.estimate": "Frelux estimate, {date}",

  // Stages
  "track.stage.site_preparation": "Site preparation",
  "track.stage.foundation": "Foundation",
  "track.stage.ground_floor": "Ground floor slab",
  "track.stage.walls": "Walls (blockwork)",
  "track.stage.structural_frame": "Columns, beams and lintels",
  "track.stage.suspended_floors": "Upper floors and stairs",
  "track.stage.roofing": "Roofing",
  "track.stage.finishes": "Finishes (plaster, tiles, paint, doors, windows)",
  "track.stage.services": "Plumbing and electrical",
  "track.stage.external_works": "Fence, gate, drainage and paving",
  "track.stage.fees_and_overheads": "Fees, transport and contingency",

  // Stage health
  "track.health.not_started": "Not started",
  "track.health.on_track": "On track",
  "track.health.paid_ahead": "Paid ahead of work",
  "track.health.over_budget": "Over budget",
  "track.health.done": "Done",
  "track.health.no_budget": "No budget",

  // Cost kinds and payment methods
  "track.kind.material": "Materials",
  "track.kind.labour": "Labour",
  "track.kind.plant": "Equipment hire",
  "track.kind.fees": "Fees and transport",
  "track.method.cash": "Cash",
  "track.method.transfer": "Bank transfer",
  "track.method.pos": "POS / card",
  "track.method.cheque": "Cheque",
  "track.method.other": "Other",

  // Summary figures
  "track.money_now": "Where the money stands",
  "track.fig.budget": "Budget",
  "track.fig.spent": "Spent so far",
  "track.fig.work_done": "Work done",
  "track.fig.forecast": "Expected final cost",
  "track.fig.funds": "Money set aside",
  "track.fig.funds_left": "Money left",
  "track.fig.gap": "Still to find",
  "track.fig.runway": "Money lasts",
  "track.runway.under_one": "under 1 month",
  "track.runway.months.one": "{n} month",
  "track.runway.months.other": "{n} months",
  "track.bar.spent": "Spent {pct}% of the budget",
  "track.bar.work": "Work {pct}% done",
  "track.funds_hint":
    "Record the money you have set aside for the build below to see whether it is enough, and how long it lasts.",

  // Attention
  "track.attention": "Needs your attention ({n})",
  "track.attention_none": "Nothing needs your attention",
  "track.in_step": "Spending is in step with the work and the budget.",
  "track.first_payment":
    "Record your first payment and update each stage's progress as the work goes on.",
  "track.alert.over.title": "{stage} has gone over its budget",
  "track.alert.over.detail": "Spent {spent} against a budget of {budget}.",
  "track.alert.over.detail_open":
    "Spent {spent} against a budget of {budget}, with {pct}% of the work still to do.",
  "track.alert.pace.title": "{stage} is heading over budget",
  "track.alert.pace.detail":
    "At the rate it is going it will cost about {forecast}, against a budget of {budget}.",
  "track.alert.ahead.title": "{stage}: paid ahead of the work",
  "track.alert.ahead.detail":
    "{ahead} has been paid for work not yet done ({done}% done, {spentPct}% of the budget spent). Hold the next payment until the work catches up.",
  "track.alert.nobudget.title": "{stage} has spending but no budget",
  "track.alert.nobudget.detail":
    "Give this stage a budget so its spending can be tracked.",
  "track.alert.overrun.title": "The build is heading {pct}% over budget",
  "track.alert.overrun.detail":
    "Expected final cost about {forecast} against a budget of {budget}.",
  "track.alert.gap.title": "The money set aside will not finish the build",
  "track.alert.gap.detail":
    "About {gap} more is needed to finish at the current forecast.",
  "track.alert.gap.lasts_under_one":
    "At the current pace the money left lasts less than a month.",
  "track.alert.gap.lasts.one":
    "At the current pace the money left lasts about {n} month.",
  "track.alert.gap.lasts.other":
    "At the current pace the money left lasts about {n} months.",
  "track.alert.runway.title":
    "The money left runs out within two months at this pace",
  "track.alert.runway.detail":
    "About {left} left, spending about {burn} a month.",
  "track.alert.overspent.title": "More has been spent than the money recorded",
  "track.alert.overspent.detail":
    "Spent {spent} against {funds} set aside. Record the extra money, or check the expenses.",
  "track.alert.unassigned.title":
    "Some spending has no stage and has used up the contingency",
  "track.alert.unassigned.detail":
    "{amount} is recorded without a stage. Put each expense in its stage to see where the money goes.",
  "track.alert.receipts.title": "{pct}% of the money spent has no receipt",
  "track.alert.receipts.detail":
    "A receipt for every payment is your proof if a supplier or contractor disputes what was paid.",
  "track.alert.future.title.one": "{n} expense is dated in the future",
  "track.alert.future.title.other": "{n} expenses are dated in the future",
  "track.alert.future.detail":
    "Check the dates: a future date is usually a typing slip.",

  // Stage table
  "track.stages": "Stages",
  "track.stages_intro":
    "Budget from {source}. Move each stage's progress as the work is finished, so payments are judged against the work actually done.",
  "track.stages_caption": "Each stage's budget, spending and progress",
  "track.col.stage": "Stage",
  "track.col.budget": "Budget",
  "track.col.spent": "Spent",
  "track.col.work_done": "Work done",
  "track.col.status": "Status",
  "track.stage_budget": "{stage} budget",
  "track.stage_work_done": "{stage} work done",
  "track.contingency": "Contingency",
  "track.contingency_budget": "Contingency budget",
  "track.contingency_left": "{amount} left, for spending with no stage",
  "track.add_stage_label": "Add a stage",
  "track.pick_stage": "Pick a stage",
  "track.add_stage": "Add stage",

  // Payments
  "track.pay.correct": "Correct a payment",
  "track.pay.record": "Record a payment",
  "track.pay.changing": "Changing “{name}”.",
  "track.pay.keeps_receipt":
    "Its receipt stays with it unless you choose a new one.",
  "track.pay.no_receipt_yet": "It has no receipt yet: you can add one now.",
  "track.pay.for": "What it was for",
  "track.pay.for_placeholder": "50 bags of cement",
  "track.pay.amount": "Amount paid",
  "track.pay.date": "Date paid",
  "track.pay.stage": "Stage",
  "track.pay.no_stage_option": "No stage (comes out of contingency)",
  "track.pay.type": "Type",
  "track.pay.paid_to": "Paid to",
  "track.pay.paid_to_placeholder": "Supplier or worker",
  "track.pay.how": "How",
  "track.pay.receipt": "Receipt (photo or PDF)",
  "track.pay.need_description": "Say what the payment was for.",
  "track.pay.need_amount": "Enter the amount paid.",
  "track.pay.need_date": "Enter the date of the payment.",
  "track.pay.attach_failed": "The receipt could not be attached.",
  "track.pay.open_failed": "The receipt could not be opened.",
  "track.pay.save_changes": "Save changes",
  "track.pay.add": "Add payment",
  "track.payments": "Payments ({n})",
  "track.download_csv": "Download spending (CSV)",
  "track.no_payments": "No payments yet.",
  "track.no_stage": "No stage",
  "track.receipt": "Receipt",
  "track.no_receipt": "No receipt",
  "track.edit_payment": "Edit payment: {name}",
  "track.delete_payment": "Delete payment: {name}",

  // Money set aside
  "track.fund.title": "Money set aside for the build",
  "track.fund.intro":
    "Savings, transfers from family abroad, a loan: record each sum as it becomes available.",
  "track.fund.amount": "Amount set aside",
  "track.fund.from": "From",
  "track.fund.from_placeholder": "Savings, salary, transfer from abroad",
  "track.fund.date": "Date received",
  "track.fund.need_amount": "Enter the amount set aside.",
  "track.fund.add": "Add money set aside",
  "track.fund.default_source": "Savings",
  "track.fund.delete": "Delete money set aside: {name}",

  // Deleting the build
  "track.delete.confirm":
    "Delete “{name}” and all its payments and receipts? This cannot be undone.",
  "track.delete.for_good": "Delete for good",
  "track.delete.keep": "Keep it",
  "track.delete.start": "Delete this build",

  // Pointer from other pages
  "track.link.aside": "Track your build spending",
  "track.link.name": "Track My Build",
};

export type TrackVars = Record<string, string | number>;
export type Translate = (key: string) => string;

/** A `track.*` phrase in the visitor's language, English when it has none. */
export function trackText(
  t: Translate,
  key: string,
  vars: TrackVars = {},
): string {
  const found = t(key);
  let text = found && found !== key ? found : (TRACK_EN[key] ?? key);
  for (const [name, value] of Object.entries(vars))
    text = text.split(`{${name}}`).join(String(value));
  return text;
}

/** A counted phrase: `{key}.one` for exactly one, `{key}.other` otherwise. */
export function trackCount(
  t: Translate,
  key: string,
  n: number,
  vars: TrackVars = {},
): string {
  return trackText(t, `${key}.${n === 1 ? "one" : "other"}`, { n, ...vars });
}

/** A stage's name: the written translation of a known stage, else the saved label. */
export function trackStage(
  t: Translate,
  stage: string,
  saved?: string,
): string {
  if (isBuildStage(stage)) {
    const english = BUILD_STAGE_LABELS[stage];
    // A label the owner renamed is theirs and stays as they wrote it.
    if (!saved || saved === english)
      return trackText(t, `track.stage.${stage}`);
  }
  return saved || stage;
}

/** Where the budget came from, in the visitor's language when Frelux wrote it. */
export function trackSourceLabel(t: Translate, label: string): string {
  if (label === "Budget typed in" || label === "Budget entered by hand")
    return trackText(t, "track.source.manual");
  const estimate = /^Frelux estimate, (\d{4}-\d{2}-\d{2})$/.exec(label);
  if (estimate)
    return trackText(t, "track.source.estimate", { date: estimate[1] });
  return label;
}

/** One alert phrase from `summarizeTracker`, in the visitor's language. */
export function trackAlertPhrase(
  t: Translate,
  phrase: { key: string; vars?: TrackVars; count?: number },
  stageName = "",
): string {
  const vars = { stage: stageName, ...(phrase.vars ?? {}) };
  return phrase.count === undefined
    ? trackText(t, phrase.key, vars)
    : trackCount(t, phrase.key, phrase.count, vars);
}
