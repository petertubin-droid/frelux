/**
 * Diaspora tracker: one project's workspace.
 *
 * Everyone sees the same facts; the actions offered differ by the viewer's role
 * on this project, and the database enforces the same split. A contractor can
 * submit an expense but cannot approve it, and the interface says so instead of
 * hiding the ledger.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  Loader2,
  PackageCheck,
  Receipt,
  ShieldAlert,
  Upload,
  Users,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/shadcn/button";
import { useSeo } from "@/lib/seo";
import { LANGUAGE_LOCALE_TAGS, useLanguage } from "@/lib/i18n";
import {
  currentUserId,
  decideExpense,
  decideMilestone,
  fetchActivity,
  fetchAttachments,
  fetchDailyReports,
  fetchDeliveries,
  fetchExpenses,
  fetchProjectMeta,
  inviteParticipant,
  recordDelivery,
  removeAttachment,
  signedEvidenceUrl,
  submitDailyReport,
  submitExpense,
  uploadEvidence,
} from "@/lib/diaspora/queries";
import {
  can,
  canFileEvidence,
  deliveryDiscrepancy,
  evidenceProblem,
  evidenceTypes,
  type EvidenceKind,
  DENIAL_REASONS,
  formatMoney,
  ROLE_LABELS,
  summariseBudget,
  type ExpenseRecord,
  type Permission,
  readNumber,
  type ProjectRole,
} from "@/lib/diaspora/permissions";
import {
  ACTIVITY_LABELS,
  EVIDENCE_KIND_LABELS,
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_STATUS_LABELS,
  MILESTONE_STATUS_LABELS,
  PAYMENT_METHODS,
  REPORT_STATUS_LABELS,
  fill,
  formatDay,
  formatMoment,
  labelFor,
} from "@/lib/diaspora/display";

const EVIDENCE_KINDS: EvidenceKind[] = [
  "progress",
  "material",
  "inspection",
  "receipt",
  "video",
];

/** The device's position, or null when refused, unavailable or too slow. */
function currentPosition(): Promise<{ lat: number; lon: number } | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation)
    return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}

type Tab =
  "overview" | "reports" | "expenses" | "materials" | "milestones" | "team";

const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "reports", label: "Site reports" },
  { key: "expenses", label: "Expenses" },
  { key: "materials", label: "Materials" },
  { key: "milestones", label: "Milestones" },
  { key: "team", label: "Team" },
];

function Denied({ permission }: { permission: Permission }) {
  const { t } = useLanguage();
  const reason = DENIAL_REASONS[permission];
  if (!reason) return null;
  return (
    <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
      <ShieldAlert aria-hidden="true" className="h-3.5 w-3.5" />
      {t(reason)}
    </p>
  );
}

export default function DiasporaProject() {
  const { projectId = "" } = useParams();
  const { t, language } = useLanguage();
  const localeTag = LANGUAGE_LOCALE_TAGS[language] ?? "en-GB";
  // English keeps the naira style the tracker was written for (₦25,000,000);
  // other languages group and place the symbol their own way.
  const moneyLocale = language === "en" ? "en-NG" : localeTag;
  const money = (amount: number | null, code: string) =>
    amount == null ? t("Not set") : formatMoney(amount, code, moneyLocale);
  const day = (value: unknown) => formatDay(value, localeTag);
  const moment = (value: unknown) => formatMoment(value, localeTag);

  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);
  const [myRole, setMyRole] = useState<ProjectRole | null>(null);
  const [project, setProject] = useState<Record<string, unknown> | null>(null);
  const [stages, setStages] = useState<Record<string, unknown>[]>([]);
  const [members, setMembers] = useState<Record<string, unknown>[]>([]);
  const [reports, setReports] = useState<Record<string, unknown>[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [deliveries, setDeliveries] = useState<Record<string, unknown>[]>([]);
  const [attachments, setAttachments] = useState<Record<string, unknown>[]>([]);
  const [activity, setActivity] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [roleError, setRoleError] = useState(false);
  const [busy, setBusy] = useState(false);
  // One action at a time: `busy` only disables the button after a render, so
  // a double tap used to submit the same expense or report twice.
  const running = useRef(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const [reportForm, setReportForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    weather: "Clear",
    workers: "0",
    work: "",
    delays: "",
    next: "",
  });
  const [expenseForm, setExpenseForm] = useState({
    category: "material",
    name: "",
    amount: "",
    recipient: "",
    method: "Bank transfer",
    date: new Date().toISOString().slice(0, 10),
    receiptPath: "",
  });
  const [deliveryForm, setDeliveryForm] = useState({
    description: "",
    ordered: "",
    delivered: "",
    accepted: "",
    supplier: "",
    date: new Date().toISOString().slice(0, 10),
    unitPrice: "",
  });
  const [evidenceForm, setEvidenceForm] = useState({
    kind: "progress" as EvidenceKind,
    description: "",
    withLocation: true,
  });
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  // A new key empties the file input after a successful upload.
  const [evidenceInputKey, setEvidenceInputKey] = useState(0);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [inviteForm, setInviteForm] = useState({
    email: "",
    role: "site_manager" as ProjectRole,
  });
  const [inviteLink, setInviteLink] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [meta, r, e, d, a, act] = await Promise.all([
        fetchProjectMeta(projectId),
        fetchDailyReports(projectId),
        fetchExpenses(projectId),
        fetchDeliveries(projectId),
        fetchAttachments(projectId),
        fetchActivity(projectId),
      ]);
      setProject(meta.project ?? null);
      setStages(meta.stages);
      setMembers(meta.members);
      setReports(r);
      setExpenses(e as ExpenseRecord[]);
      setDeliveries(d);
      setAttachments(a);
      setActivity(act);
    } catch {
      // A failed read used to leave the spinner up (a throw) or show an
      // empty ledger with ₦0 approved spend (a swallowed error), which an
      // owner abroad would read as "nothing has been spent".
      setLoadError(
        "We could not load this project. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const loadRole = useCallback(async () => {
    setRoleError(false);
    try {
      // The viewer's own role is derived from the same helper the database uses.
      const { supabase } = await import("@/lib/supabase");
      const { data, error: rpcError } = await supabase.rpc("project_role", {
        p_project: projectId,
      });
      if (rpcError) throw rpcError;
      setMyRole((data as ProjectRole) ?? null);
      // Who uploaded what decides who may remove it; a failed lookup only
      // hides Remove on the viewer's own files, so it is not an error.
      try {
        setUserId((await currentUserId()) ?? null);
      } catch {
        setUserId(null);
      }
    } catch {
      setMyRole(null);
      setRoleError(true);
    }
  }, [projectId]);

  useEffect(() => {
    load();
    loadRole();
  }, [load, loadRole]);

  useSeo({
    title: "Project workspace | FRELUX Diaspora Site Tracker",
    description:
      "Daily site reports, expenditure approvals, material deliveries, milestone decisions and private evidence for one construction project.",
    canonicalPath: `/diaspora-tracker/${projectId}`,
    noIndex: true,
  });

  const budget =
    typeof project?.budget === "number" ? (project.budget as number) : null;
  const currency =
    typeof project?.currency === "string"
      ? (project.currency as string)
      : "NGN";
  const summary = useMemo(
    () => summariseBudget(budget, expenses, currency),
    [budget, expenses, currency],
  );

  const overBudget = summary.remaining != null && summary.remaining < 0;

  const outstanding = useMemo(
    () => expenses.filter((e) => e.status === "submitted").length,
    [expenses],
  );
  // Milestones the site manager has submitted (not disputed ones): the note
  // below asks the owner or inspector to decide them.
  const awaitingDecision = useMemo(
    () =>
      stages.filter((s) => (s as { status?: string }).status === "submitted")
        .length,
    [stages],
  );

  async function act(
    fn: () => Promise<{ error?: string }>,
    success: string | (() => string),
    onDone?: () => void,
  ) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await fn();
      if (result.error) {
        setError(t(result.error));
        return;
      }
      onDone?.();
      setNotice(typeof success === "function" ? success() : success);
      await load();
    } catch {
      setError(
        t("That did not go through. Check your connection and try again."),
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const reportWorkers = readNumber(reportForm.workers);
  const reportProblem =
    reportWorkers == null || !Number.isInteger(reportWorkers)
      ? t("Enter the workers present as a whole number (0 if none).")
      : null;

  const expenseAmount = readNumber(expenseForm.amount);
  const expenseProblem = !expenseForm.amount.trim()
    ? null
    : expenseAmount == null || expenseAmount <= 0
      ? fill(t("Enter the amount as a number above 0, in {currency}."), {
          currency:
            typeof project?.currency === "string" ? project.currency : "NGN",
        })
      : null;

  const ordered = readNumber(deliveryForm.ordered);
  const delivered = readNumber(deliveryForm.delivered);
  const accepted = readNumber(deliveryForm.accepted);
  const unitPrice = deliveryForm.unitPrice.trim()
    ? readNumber(deliveryForm.unitPrice)
    : null;
  const deliveryProblem = !deliveryForm.description.trim()
    ? null
    : ordered == null || delivered == null || accepted == null
      ? t("Enter the quantity ordered, delivered and accepted (0 if none).")
      : accepted > delivered
        ? t("Accepted cannot be more than was delivered.")
        : deliveryForm.unitPrice.trim() && unitPrice == null
          ? t("Enter the unit price as a number, or leave it empty.")
          : null;

  const evidenceIssue = evidenceProblem(evidenceForm.kind, evidenceFile);
  const evidenceKinds = EVIDENCE_KINDS.filter((k) =>
    canFileEvidence(myRole, k),
  );
  const canRemove = (a: Record<string, unknown>) =>
    myRole === "owner" || (userId != null && a.uploaded_by === userId);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />{" "}
        {t("Loading project…")}
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-sm">
        <p role="alert" className="text-destructive">
          {t(loadError)}
        </p>
        <Button className="mt-4" size="sm" onClick={() => load()}>
          {t("Try again")}
        </Button>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-sm">
        <p>
          {t(
            "This project is not available to you. If you were invited, ask the owner to check the invitation email used, or to issue a new invitation.",
          )}
        </p>
        <Link to="/diaspora-tracker" className="mt-4 inline-block underline">
          {t("Back to your projects")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        variant="tool"
        eyebrow={myRole ? t(ROLE_LABELS[myRole]) : t("Viewer")}
        title={String(project.name ?? "Project")}
        subtitle={[
          String(project.project_type ?? t("Project")),
          fill(t("{currency} tracking"), { currency }),
          outstanding === 1
            ? t("1 expense awaiting approval")
            : outstanding > 1
              ? fill(t("{count} expenses awaiting approval"), {
                  count: outstanding,
                })
              : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Diaspora Site Tracker"), path: "/diaspora-tracker" },
          { label: String(project.name ?? "Project") },
        ]}
      />

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap gap-2">
          {TABS.map((item) => (
            <Button
              key={item.key}
              size="sm"
              variant={tab === item.key ? "default" : "outline"}
              aria-pressed={tab === item.key}
              onClick={() => setTab(item.key)}
            >
              {t(item.label)}
            </Button>
          ))}
        </div>

        {roleError && (
          <p
            role="alert"
            className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-sm text-amber-800 dark:text-amber-300"
          >
            {t(
              "We could not check your role on this project, so actions are hidden for now.",
            )}
            <Button size="sm" variant="outline" onClick={() => loadRole()}>
              {t("Try again")}
            </Button>
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400"
          >
            {notice}
          </p>
        )}

        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: t("Budget"),
                  value: money(summary.budget, currency),
                },
                {
                  label: t("Approved spend"),
                  value: money(summary.approved, currency),
                },
                {
                  label: t("Pending approval"),
                  value: money(summary.pending, currency),
                },
                {
                  // Approved spend only, the same basis as the progress bar:
                  // the tile used to say "Over budget" as soon as approved
                  // plus pending passed the budget while showing "Remaining"
                  // from approved spend, so one tile mixed two figures.
                  label: overBudget ? t("Over budget") : t("Remaining"),
                  value: money(
                    overBudget && summary.remaining != null
                      ? Math.abs(summary.remaining)
                      : summary.remaining,
                    currency,
                  ),
                },
              ].map((tile) => (
                <div
                  key={tile.label}
                  className="rounded-xl border border-border/70 bg-card p-4"
                >
                  <p className="text-xs text-muted-foreground">{tile.label}</p>
                  <p className="mt-1 text-lg font-semibold">{tile.value}</p>
                </div>
              ))}
            </div>

            {summary.excluded_currencies.length > 0 && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
                {fill(
                  t(
                    "Expenses in {currencies} are listed but not added to this total: FRELUX does not invent an exchange rate.",
                  ),
                  { currencies: summary.excluded_currencies.join(", ") },
                )}
              </p>
            )}

            {summary.budget != null && (
              <div className="rounded-xl border border-border/70 bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{t("Approved spend against budget")}</span>
                  <span>{summary.committed_percent}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${overBudget ? "bg-destructive" : "bg-primary"}`}
                    style={{ width: `${summary.committed_percent}%` }}
                  />
                </div>
                {summary.pending > 0 && summary.variance != null && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {summary.variance >= 0
                      ? fill(
                          t(
                            "If every pending expense is approved, {amount} of the budget will remain.",
                          ),
                          { amount: money(summary.variance, currency) },
                        )
                      : fill(
                          t(
                            "If every pending expense is approved, the project will be {amount} over budget.",
                          ),
                          {
                            amount: money(Math.abs(summary.variance), currency),
                          },
                        )}
                  </p>
                )}
              </div>
            )}

            <section className="space-y-2" aria-labelledby="evidence-heading">
              <h3
                id="evidence-heading"
                className="flex items-center gap-2 text-sm font-semibold"
              >
                <Camera aria-hidden="true" className="h-4 w-4" />{" "}
                {t("Recent evidence")}
              </h3>
              {evidenceKinds.length > 0 && (
                <div className="grid gap-3 rounded-xl border border-border/70 bg-card p-4 sm:grid-cols-3">
                  <label className="text-xs">
                    <span className="text-muted-foreground">
                      {t("Kind of evidence")}
                    </span>
                    <select
                      value={evidenceForm.kind}
                      onChange={(e) =>
                        setEvidenceForm((f) => ({
                          ...f,
                          kind: e.target.value as EvidenceKind,
                        }))
                      }
                      className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                    >
                      {evidenceKinds.map((k) => (
                        <option key={k} value={k}>
                          {t(EVIDENCE_KIND_LABELS[k])}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs sm:col-span-2">
                    <span className="text-muted-foreground">
                      {t("Photo, video or document")}
                    </span>
                    <input
                      key={evidenceInputKey}
                      type="file"
                      accept={evidenceTypes(evidenceForm.kind).join(",")}
                      capture={
                        evidenceForm.kind === "receipt"
                          ? undefined
                          : "environment"
                      }
                      onChange={(e) =>
                        setEvidenceFile(e.target.files?.[0] ?? null)
                      }
                      className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border file:border-border/70 file:bg-background file:px-3 file:py-1.5"
                    />
                  </label>
                  <label className="text-xs sm:col-span-2">
                    <span className="text-muted-foreground">
                      {t("What it shows (optional)")}
                    </span>
                    <input
                      value={evidenceForm.description}
                      onChange={(e) =>
                        setEvidenceForm((f) => ({
                          ...f,
                          description: e.target.value,
                        }))
                      }
                      maxLength={500}
                      className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                    />
                  </label>
                  <label className="flex items-center gap-2 self-end text-xs">
                    <input
                      type="checkbox"
                      checked={evidenceForm.withLocation}
                      onChange={(e) =>
                        setEvidenceForm((f) => ({
                          ...f,
                          withLocation: e.target.checked,
                        }))
                      }
                    />
                    {t("Record where I am (GPS)")}
                  </label>
                  {evidenceIssue && (
                    <p
                      role="alert"
                      className="text-xs text-destructive sm:col-span-3"
                    >
                      {t(evidenceIssue)}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
                    <Button
                      disabled={busy || !evidenceFile || evidenceIssue != null}
                      onClick={() => {
                        const file = evidenceFile;
                        if (!file) return;
                        let located = false;
                        void act(
                          async () => {
                            const gps = evidenceForm.withLocation
                              ? await currentPosition()
                              : null;
                            located = gps != null;
                            const { error: uploadError } = await uploadEvidence(
                              {
                                projectId,
                                file,
                                kind: evidenceForm.kind,
                                description:
                                  evidenceForm.description.trim() || undefined,
                                gps,
                                deviceMeta: {
                                  source: "web",
                                  file_last_modified: file.lastModified,
                                },
                              },
                            );
                            return uploadError ? { error: uploadError } : {};
                          },
                          () =>
                            evidenceForm.withLocation && !located
                              ? t(
                                  "Evidence uploaded. Your location was not available, so it was saved without GPS.",
                                )
                              : t("Evidence uploaded."),
                          () => {
                            setEvidenceFile(null);
                            setEvidenceInputKey((k) => k + 1);
                            setEvidenceForm((f) => ({ ...f, description: "" }));
                          },
                        );
                      }}
                    >
                      <Upload aria-hidden="true" className="mr-1 h-4 w-4" />{" "}
                      {t("Upload evidence")}
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "Photos and videos up to 60 MB. Receipts as PDF, JPEG or PNG.",
                      )}
                    </p>
                  </div>
                </div>
              )}
              {attachments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("No photographs or documents yet.")}
                </p>
              ) : (
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {attachments.slice(0, 8).map((a) => (
                    <li
                      key={String(a.id)}
                      className="rounded-lg border border-border/70 bg-card p-2"
                    >
                      <button
                        className="w-full truncate text-left text-xs underline"
                        aria-label={fill(t("Open {file}"), {
                          file: String(a.file_name),
                        })}
                        onClick={async () => {
                          const url = await signedEvidenceUrl(String(a.id));
                          if (url)
                            window.open(url, "_blank", "noopener,noreferrer");
                          else setError(t("That file could not be opened."));
                        }}
                      >
                        {String(a.file_name)}
                      </button>
                      {a.description ? (
                        <p className="mt-1 line-clamp-2 text-xs">
                          {String(a.description)}
                        </p>
                      ) : null}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t(labelFor(EVIDENCE_KIND_LABELS, a.kind))}
                        {" · "}
                        {a.gps_lat != null ? t("GPS captured") : t("no GPS")}
                        {a.captured_at || a.created_at
                          ? ` · ${moment(a.captured_at ?? a.created_at)}`
                          : ""}
                      </p>
                      {canRemove(a) &&
                        (confirmRemove === String(a.id) ? (
                          <div className="mt-1 flex flex-wrap gap-1">
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={busy}
                              aria-label={fill(t("Yes, remove {file}"), {
                                file: String(a.file_name),
                              })}
                              onClick={() =>
                                act(
                                  () =>
                                    removeAttachment({
                                      id: String(a.id),
                                      projectId,
                                    }),
                                  t("Evidence removed."),
                                  () => setConfirmRemove(null),
                                )
                              }
                            >
                              {t("Yes, remove")}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmRemove(null)}
                            >
                              {t("Keep")}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="mt-1 h-7 px-2 text-xs"
                            aria-label={fill(t("Remove {file}"), {
                              file: String(a.file_name),
                            })}
                            onClick={() => setConfirmRemove(String(a.id))}
                          >
                            {t("Remove")}
                          </Button>
                        ))}
                    </li>
                  ))}
                </ul>
              )}
              {attachments.length > 8 && (
                <p className="text-xs text-muted-foreground">
                  {fill(t("Showing the latest 8 of {count} files."), {
                    count: attachments.length,
                  })}
                </p>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <ClipboardList aria-hidden="true" className="h-4 w-4" />{" "}
                {t("Latest site reports")}
              </h3>
              {reports.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("No daily reports yet.")}
                </p>
              ) : (
                <ul className="space-y-2">
                  {reports.slice(0, 3).map((r) => (
                    <li
                      key={String(r.id)}
                      className="rounded-lg border border-border/70 bg-card p-3 text-sm"
                    >
                      <p className="font-medium">
                        {day(r.log_date)} ·{" "}
                        {r.weather_condition
                          ? String(r.weather_condition)
                          : t("weather not stated")}
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        {String(r.work_performed ?? "")}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {fill(t("{count} workers · reported {time}"), {
                          count: String(r.workers_count ?? 0),
                          time: moment(r.created_at),
                        })}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Receipt aria-hidden="true" className="h-4 w-4" />{" "}
                {t("Activity")}
              </h3>
              <ul className="space-y-1 text-xs text-muted-foreground">
                {activity.length === 0 && (
                  <li>{t("No activity recorded yet.")}</li>
                )}
                {activity.slice(0, 12).map((a) => (
                  <li key={String(a.id)}>
                    {moment(a.created_at)} ·{" "}
                    {t(labelFor(ACTIVITY_LABELS, a.action))}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {tab === "reports" && (
          <div className="space-y-6">
            {can(myRole, "submit_daily_report") ? (
              <div className="grid gap-3 rounded-xl border border-border/70 bg-card p-4 sm:grid-cols-2">
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Report date")}
                  </span>
                  <input
                    type="date"
                    value={reportForm.date}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, date: e.target.value }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">{t("Weather")}</span>
                  <input
                    value={reportForm.weather}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, weather: e.target.value }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Workers present")}
                  </span>
                  <input
                    value={reportForm.workers}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, workers: e.target.value }))
                    }
                    inputMode="numeric"
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Next day activities")}
                  </span>
                  <input
                    value={reportForm.next}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, next: e.target.value }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs sm:col-span-2">
                  <span className="text-muted-foreground">
                    {t("Work completed")}
                  </span>
                  <textarea
                    value={reportForm.work}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, work: e.target.value }))
                    }
                    rows={3}
                    className="mt-1 w-full rounded-md border border-border/70 bg-background p-2 text-sm"
                  />
                </label>
                <label className="text-xs sm:col-span-2">
                  <span className="text-muted-foreground">
                    {t("Delays and issues")}
                  </span>
                  <input
                    value={reportForm.delays}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, delays: e.target.value }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <div className="sm:col-span-2">
                  {reportProblem && (
                    <p role="alert" className="mb-2 text-xs text-destructive">
                      {reportProblem}
                    </p>
                  )}
                  <Button
                    disabled={
                      busy ||
                      reportForm.work.trim().length < 3 ||
                      reportProblem != null
                    }
                    onClick={() =>
                      act(
                        () =>
                          submitDailyReport({
                            projectId,
                            logDate: reportForm.date,
                            weather: reportForm.weather.trim(),
                            workers: reportWorkers ?? 0,
                            workPerformed: reportForm.work.trim(),
                            delays: reportForm.delays.trim(),
                            nextDay: reportForm.next.trim(),
                          }),
                        t("Report submitted."),
                        () =>
                          setReportForm((f) => ({
                            ...f,
                            workers: "0",
                            work: "",
                            delays: "",
                            next: "",
                          })),
                      )
                    }
                  >
                    {busy ? (
                      <Loader2
                        aria-hidden="true"
                        className="h-4 w-4 animate-spin"
                      />
                    ) : (
                      t("Submit daily report")
                    )}
                  </Button>
                </div>
              </div>
            ) : (
              <Denied permission="submit_daily_report" />
            )}

            <ul className="space-y-2">
              {reports.map((r) => (
                <li
                  key={String(r.id)}
                  className="rounded-lg border border-border/70 bg-card p-3 text-sm"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-medium">{day(r.log_date)}</p>
                    <span className="text-xs text-muted-foreground">
                      {t(
                        labelFor(REPORT_STATUS_LABELS, r.status ?? "submitted"),
                      )}
                    </span>
                  </div>
                  <p className="mt-1">{String(r.work_performed ?? "")}</p>
                  {r.next_day_activities ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {fill(t("Next: {text}"), {
                        text: String(r.next_day_activities),
                      })}
                    </p>
                  ) : null}
                  {r.delays_issues ? (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                      {fill(t("Issues: {text}"), {
                        text: String(r.delays_issues),
                      })}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}

        {tab === "expenses" && (
          <div className="space-y-6">
            {can(myRole, "submit_expense") && (
              <div className="grid gap-3 rounded-xl border border-border/70 bg-card p-4 sm:grid-cols-3">
                <label className="text-xs">
                  <span className="text-muted-foreground">{t("Category")}</span>
                  <select
                    value={expenseForm.category}
                    onChange={(e) =>
                      setExpenseForm((f) => ({
                        ...f,
                        category: e.target.value,
                      }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  >
                    {[
                      // Values must match project_expenses_category_check.
                      "material",
                      "labour",
                      "transport",
                      "equipment",
                      "professional_fees",
                      "contractor_payment",
                      "misc",
                    ].map((c) => (
                      <option key={c} value={c}>
                        {t(labelFor(EXPENSE_CATEGORY_LABELS, c))}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Description")}
                  </span>
                  <input
                    value={expenseForm.name}
                    onChange={(e) =>
                      setExpenseForm((f) => ({ ...f, name: e.target.value }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {fill(t("Amount ({currency})"), { currency })}
                  </span>
                  <input
                    value={expenseForm.amount}
                    onChange={(e) =>
                      setExpenseForm((f) => ({ ...f, amount: e.target.value }))
                    }
                    inputMode="decimal"
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Recipient")}
                  </span>
                  <input
                    value={expenseForm.recipient}
                    onChange={(e) =>
                      setExpenseForm((f) => ({
                        ...f,
                        recipient: e.target.value,
                      }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Payment date")}
                  </span>
                  <input
                    type="date"
                    value={expenseForm.date}
                    onChange={(e) =>
                      setExpenseForm((f) => ({ ...f, date: e.target.value }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Payment method")}
                  </span>
                  <select
                    value={expenseForm.method}
                    onChange={(e) =>
                      setExpenseForm((f) => ({ ...f, method: e.target.value }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {t(m)}
                      </option>
                    ))}
                  </select>
                </label>
                {expenseProblem && (
                  <p
                    role="alert"
                    className="text-xs text-destructive sm:col-span-3"
                  >
                    {expenseProblem}
                  </p>
                )}
                <div className="flex items-end">
                  <Button
                    disabled={
                      busy ||
                      !expenseForm.name.trim() ||
                      expenseAmount == null ||
                      expenseAmount <= 0
                    }
                    onClick={() =>
                      act(
                        () =>
                          submitExpense({
                            projectId,
                            category: expenseForm.category,
                            name: expenseForm.name.trim(),
                            amount: expenseAmount ?? 0,
                            currency,
                            spentAt: expenseForm.date,
                            recipient:
                              expenseForm.recipient.trim() || undefined,
                            paymentMethod: expenseForm.method,
                          }),
                        t("Expense submitted for approval."),
                        () =>
                          setExpenseForm((f) => ({
                            ...f,
                            name: "",
                            amount: "",
                            recipient: "",
                          })),
                      )
                    }
                  >
                    {t("Submit expense")}
                  </Button>
                </div>
              </div>
            )}
            {!can(myRole, "approve_expense") && (
              <Denied permission="approve_expense" />
            )}

            <div className="overflow-x-auto rounded-xl border border-border/70">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">{t("Date")}</th>
                    <th className="px-3 py-2 font-medium">{t("Item")}</th>
                    <th className="px-3 py-2 font-medium">{t("Category")}</th>
                    <th className="px-3 py-2 font-medium">{t("Amount")}</th>
                    <th className="px-3 py-2 font-medium">{t("State")}</th>
                    <th className="px-3 py-2 font-medium">{t("Decision")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {expenses.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-3 py-6 text-center text-muted-foreground"
                      >
                        {t("No expenditure recorded yet.")}
                      </td>
                    </tr>
                  )}
                  {expenses.map((e) => (
                    <tr key={e.id}>
                      <td className="px-3 py-2 text-xs">{day(e.spent_at)}</td>
                      <td className="px-3 py-2">
                        {e.name}
                        {e.receipt_path ? (
                          <span className="ml-2 text-xs text-muted-foreground">
                            {t("receipt attached")}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {t(labelFor(EXPENSE_CATEGORY_LABELS, e.category))}
                      </td>
                      <td className="px-3 py-2">
                        {money(Number(e.amount), e.currency)}
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {t(labelFor(EXPENSE_STATUS_LABELS, e.status))}
                      </td>
                      <td className="px-3 py-2">
                        {e.status === "submitted" &&
                        can(myRole, "approve_expense") ? (
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              aria-label={fill(t("Approve {name}"), {
                                name: e.name,
                              })}
                              onClick={() =>
                                act(
                                  () =>
                                    decideExpense({
                                      id: e.id,
                                      projectId,
                                      decision: "approved",
                                    }),
                                  t("Expense approved."),
                                )
                              }
                            >
                              <CheckCircle2
                                aria-hidden="true"
                                className="mr-1 h-3 w-3"
                              />{" "}
                              {t("Approve")}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              aria-label={fill(t("Reject {name}"), {
                                name: e.name,
                              })}
                              onClick={() =>
                                act(
                                  () =>
                                    decideExpense({
                                      id: e.id,
                                      projectId,
                                      decision: "rejected",
                                    }),
                                  t("Expense rejected."),
                                )
                              }
                            >
                              {t("Reject")}
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {e.decision_note ?? "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "materials" && (
          <div className="space-y-6">
            {can(myRole, "record_materials") && (
              <div className="grid gap-3 rounded-xl border border-border/70 bg-card p-4 sm:grid-cols-4">
                <label className="text-xs sm:col-span-2">
                  <span className="text-muted-foreground">{t("Material")}</span>
                  <input
                    value={deliveryForm.description}
                    onChange={(e) =>
                      setDeliveryForm((f) => ({
                        ...f,
                        description: e.target.value,
                      }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">{t("Ordered")}</span>
                  <input
                    value={deliveryForm.ordered}
                    onChange={(e) =>
                      setDeliveryForm((f) => ({
                        ...f,
                        ordered: e.target.value,
                      }))
                    }
                    inputMode="decimal"
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Delivered")}
                  </span>
                  <input
                    value={deliveryForm.delivered}
                    onChange={(e) =>
                      setDeliveryForm((f) => ({
                        ...f,
                        delivered: e.target.value,
                      }))
                    }
                    inputMode="decimal"
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">{t("Accepted")}</span>
                  <input
                    value={deliveryForm.accepted}
                    onChange={(e) =>
                      setDeliveryForm((f) => ({
                        ...f,
                        accepted: e.target.value,
                      }))
                    }
                    inputMode="decimal"
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">{t("Supplier")}</span>
                  <input
                    value={deliveryForm.supplier}
                    onChange={(e) =>
                      setDeliveryForm((f) => ({
                        ...f,
                        supplier: e.target.value,
                      }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Delivery date")}
                  </span>
                  <input
                    type="date"
                    value={deliveryForm.date}
                    onChange={(e) =>
                      setDeliveryForm((f) => ({ ...f, date: e.target.value }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Unit price (optional)")}
                  </span>
                  <input
                    value={deliveryForm.unitPrice}
                    onChange={(e) =>
                      setDeliveryForm((f) => ({
                        ...f,
                        unitPrice: e.target.value,
                      }))
                    }
                    inputMode="decimal"
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                {deliveryProblem && (
                  <p
                    role="alert"
                    className="text-xs text-destructive sm:col-span-3"
                  >
                    {deliveryProblem}
                  </p>
                )}
                <div className="flex items-end sm:col-span-2">
                  <Button
                    disabled={
                      busy ||
                      !deliveryForm.description.trim() ||
                      deliveryProblem != null
                    }
                    onClick={() =>
                      act(
                        () =>
                          recordDelivery({
                            projectId,
                            description: deliveryForm.description.trim(),
                            quantityOrdered: ordered ?? 0,
                            quantityDelivered: delivered ?? 0,
                            quantityAccepted: accepted ?? 0,
                            supplier: deliveryForm.supplier.trim() || undefined,
                            deliveryDate: deliveryForm.date,
                            unitPrice,
                          }),
                        t("Delivery recorded."),
                        () =>
                          setDeliveryForm((f) => ({
                            ...f,
                            description: "",
                            ordered: "",
                            delivered: "",
                            accepted: "",
                            supplier: "",
                            unitPrice: "",
                          })),
                      )
                    }
                  >
                    <PackageCheck aria-hidden="true" className="mr-1 h-4 w-4" />{" "}
                    {t("Record delivery")}
                  </Button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-border/70">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">{t("Delivery")}</th>
                    <th className="px-3 py-2 font-medium">{t("Ordered")}</th>
                    <th className="px-3 py-2 font-medium">{t("Delivered")}</th>
                    <th className="px-3 py-2 font-medium">{t("Accepted")}</th>
                    <th className="px-3 py-2 font-medium">
                      {t("Discrepancy")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {deliveries.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-6 text-center text-muted-foreground"
                      >
                        {t("No deliveries recorded yet.")}
                      </td>
                    </tr>
                  )}
                  {deliveries.map((d) => {
                    const check = deliveryDiscrepancy({
                      quantity_ordered: Number(d.quantity_ordered),
                      quantity_delivered: Number(d.quantity_delivered),
                      quantity_accepted: Number(d.quantity_accepted),
                    });
                    return (
                      <tr key={String(d.id)}>
                        <td className="px-3 py-2">
                          {String(d.description)}
                          <span className="block text-xs text-muted-foreground">
                            {day(d.delivery_date)} ·{" "}
                            {d.supplier
                              ? String(d.supplier)
                              : t("supplier not stated")}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          {String(d.quantity_ordered)}
                        </td>
                        <td className="px-3 py-2">
                          {String(d.quantity_delivered)}
                        </td>
                        <td className="px-3 py-2">
                          {String(d.quantity_accepted)}
                        </td>
                        <td className="px-3 py-2 text-xs">
                          {check.has_issue ? (
                            <span className="text-amber-700 dark:text-amber-400">
                              {check.shortfall > 0
                                ? fill(t("{count} short"), {
                                    count: check.shortfall,
                                  })
                                : ""}
                              {check.shortfall > 0 && check.rejected > 0
                                ? ", "
                                : ""}
                              {check.rejected > 0
                                ? fill(t("{count} rejected"), {
                                    count: check.rejected,
                                  })
                                : ""}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">
                              {t("None")}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "milestones" && (
          <ul className="space-y-2">
            {stages.length === 0 && (
              <li className="rounded-lg border border-dashed border-border/70 p-6 text-sm text-muted-foreground">
                {t("This project has no milestones defined yet.")}
              </li>
            )}
            {stages.map((s) => {
              const status = String(
                (s as { status?: string }).status ?? "pending",
              );
              return (
                <li
                  key={String(s.id)}
                  className="rounded-lg border border-border/70 bg-card p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">{String(s.stage_name)}</p>
                      <p className="text-xs text-muted-foreground">
                        {t(labelFor(MILESTONE_STATUS_LABELS, status))}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      {can(myRole, "update_milestone") &&
                        status !== "approved" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              act(
                                () =>
                                  decideMilestone({
                                    id: String(s.id),
                                    projectId,
                                    decision: "submitted",
                                  }),
                                t("Milestone submitted for a decision."),
                              )
                            }
                          >
                            {t("Mark submitted")}
                          </Button>
                        )}
                      {can(myRole, "decide_milestone") &&
                        status === "submitted" && (
                          <>
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                act(
                                  () =>
                                    decideMilestone({
                                      id: String(s.id),
                                      projectId,
                                      decision: "approved",
                                    }),
                                  t("Milestone approved."),
                                )
                              }
                            >
                              {t("Approve")}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() =>
                                act(
                                  () =>
                                    decideMilestone({
                                      id: String(s.id),
                                      projectId,
                                      decision: "disputed",
                                    }),
                                  t("Milestone disputed."),
                                )
                              }
                            >
                              {t("Dispute")}
                            </Button>
                          </>
                        )}
                    </div>
                  </div>
                </li>
              );
            })}
            {awaitingDecision > 0 && can(myRole, "decide_milestone") && (
              <li className="text-xs text-muted-foreground">
                {awaitingDecision === 1
                  ? t("1 milestone awaiting your decision.")
                  : fill(t("{count} milestones awaiting your decision."), {
                      count: awaitingDecision,
                    })}
              </li>
            )}
          </ul>
        )}

        {tab === "team" && (
          <div className="space-y-6">
            <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-card">
              {members.length === 0 && (
                <li className="p-4 text-sm text-muted-foreground">
                  {t("No participants recorded yet.")}
                </li>
              )}
              {members.map((m) => (
                <li
                  key={String(m.user_id)}
                  className="flex items-center justify-between p-3 text-sm"
                >
                  <span className="truncate text-xs text-muted-foreground">
                    {String(m.user_id)}
                  </span>
                  <span className="rounded-full border border-border px-2 py-0.5 text-xs">
                    {ROLE_LABELS[String(m.role) as ProjectRole]
                      ? t(ROLE_LABELS[String(m.role) as ProjectRole])
                      : String(m.role)}
                  </span>
                </li>
              ))}
            </ul>

            {can(myRole, "invite_participants") ? (
              <div className="grid gap-3 rounded-xl border border-border/70 bg-card p-4 sm:grid-cols-3">
                <label className="text-xs sm:col-span-2">
                  <span className="text-muted-foreground">
                    {t("Email of the person you are inviting")}
                  </span>
                  <input
                    value={inviteForm.email}
                    onChange={(e) =>
                      setInviteForm((f) => ({ ...f, email: e.target.value }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  />
                </label>
                <label className="text-xs">
                  <span className="text-muted-foreground">
                    {t("Role on this project")}
                  </span>
                  <select
                    value={inviteForm.role}
                    onChange={(e) =>
                      setInviteForm((f) => ({
                        ...f,
                        role: e.target.value as ProjectRole,
                      }))
                    }
                    className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
                  >
                    <option value="site_manager">{t("Site manager")}</option>
                    <option value="contractor">{t("Contractor")}</option>
                    <option value="inspector">{t("Inspector")}</option>
                    <option value="owner">{t("Co-owner")}</option>
                  </select>
                </label>
                <div className="sm:col-span-3">
                  <Button
                    disabled={
                      busy ||
                      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
                        inviteForm.email.trim(),
                      )
                    }
                    onClick={() => {
                      setInviteLink(null);
                      void act(
                        async () => {
                          const { link, error: inviteError } =
                            await inviteParticipant({
                              projectId,
                              email: inviteForm.email.trim().toLowerCase(),
                              role: inviteForm.role,
                            });
                          if (inviteError || !link) {
                            return {
                              error:
                                inviteError ??
                                t("The invitation could not be created."),
                            };
                          }
                          setInviteLink(link);
                          return {};
                        },
                        t("Invitation created. It expires in 72 hours."),
                        () => setInviteForm((f) => ({ ...f, email: "" })),
                      );
                    }}
                  >
                    <Users aria-hidden="true" className="mr-1 h-4 w-4" />{" "}
                    {t("Create invitation")}
                  </Button>
                </div>
                {inviteLink && (
                  <div className="sm:col-span-3">
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "Share this link privately. It can be used once, by the invited email address, and expires in 72 hours.",
                      )}
                    </p>
                    <code className="mt-1 block overflow-x-auto rounded bg-muted p-2 text-xs">
                      {inviteLink}
                    </code>
                  </div>
                )}
              </div>
            ) : (
              <Denied permission="invite_participants" />
            )}
          </div>
        )}

        {attachments.length > 0 && tab === "overview" && (
          <p className="text-xs text-muted-foreground">
            <Upload aria-hidden="true" className="mr-1 inline h-3 w-3" />
            {t(
              "Evidence is private. Opening a file generates a link valid for five minutes.",
            )}
          </p>
        )}
      </div>
    </>
  );
}
