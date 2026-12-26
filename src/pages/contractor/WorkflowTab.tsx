/**
 * WorkflowTab — the premium global surface for the RFI / submittal /
 * change-order control plane (Global Operations Engine #7).
 *
 * Design contract (globalization-standard, matches the dashboard's
 * premium language):
 *  - Semantic theme tokens only (no hardcoded colors, dark-mode safe).
 *  - Currency via formatByCode with the project's OWN currency —
 *    no NGN assumption; dates via locale-safe toLocaleDateString.
 *  - Deterministic engine drives every button: only the transitions
 *    the state machine allows are rendered.
 *  - Immutable audit trail + revision history visible per document.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatByCode } from "@/lib/international/currency-format";
import {
  type WorkflowDocument,
  type WorkflowEvent,
  type WorkflowPriority,
  type WorkflowStatus,
  type WorkflowDocType,
  isOverdue,
  nextStatuses,
  summarize,
} from "@/lib/workflow/workflow-engine";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import {
  isEmailNotifyActive,
  isPushNotifyActive,
} from "@/lib/workflow/notifications";
import {
  isWorkflowPushEnabled,
  isWorkflowPushSupported,
  subscribeWorkflowPush,
  unsubscribeWorkflowPush,
} from "@/lib/workflow/push";
import {
  addWorkflowComment,
  createWorkflowDocument,
  fetchProjectWorkflowDocuments,
  fetchWorkflowEvents,
  transitionWorkflowDocument,
} from "@/lib/workflow/queries";
import {
  inviteWorkflowParticipant,
  listWorkflowParticipants,
  removeWorkflowParticipant,
  type WorkflowParticipant,
  type WorkflowParticipantRole,
} from "@/lib/workflow/participants";
import {
  deleteWorkflowAttachment,
  getAttachmentUrl,
  listWorkflowAttachments,
  uploadWorkflowAttachment,
  type WorkflowAttachment,
} from "@/lib/workflow/attachments";
import {
  exportWorkflowAudit,
  exportWorkflowDocumentsCsv,
} from "@/lib/workflow/exports";
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Mail,
  Bell,
  UserPlus,
  Paperclip,
  Download,
  FileDown,
  Trash2,
  X,
} from "lucide-react";

const STATUS_STYLES: Record<WorkflowStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  open: "bg-primary/10 text-primary",
  in_review: "bg-primary/10 text-primary",
  answered: "bg-emerald-600/10 text-emerald-600 dark:text-emerald-400",
  approved: "bg-emerald-600/10 text-emerald-600 dark:text-emerald-400",
  rejected: "bg-destructive/10 text-destructive",
  closed: "bg-muted text-muted-foreground",
};

const PRIORITY_STYLES: Record<WorkflowPriority, string> = {
  low: "bg-muted text-muted-foreground",
  normal: "bg-muted text-muted-foreground",
  high: "bg-amber-600/10 text-amber-600 dark:text-amber-400",
  urgent: "bg-destructive/10 text-destructive",
};

/** English wording for the record words the tab shows. Each is looked up
 * under a `workflow.*` key so a translation can't borrow a same-spelled
 * word from elsewhere on the site ("Open" the verb, "Viewer" as in TV). */
const WORKFLOW_EN: Record<string, string> = {
  "workflow.status.draft": "Draft",
  "workflow.status.open": "Open",
  "workflow.status.in_review": "In review",
  "workflow.status.answered": "Answered",
  "workflow.status.approved": "Approved",
  "workflow.status.rejected": "Rejected",
  "workflow.status.closed": "Closed",
  "workflow.priority.low": "Low",
  "workflow.priority.normal": "Normal",
  "workflow.priority.high": "High",
  "workflow.priority.urgent": "Urgent",
  "workflow.priority_label": "Priority: {priority}",
  "workflow.role.reviewer": "Reviewer",
  "workflow.role.viewer": "Viewer",
  "workflow.event.created": "Created",
  "workflow.event.revision": "Revision",
  "workflow.event.comment": "Note",
  "workflow.by": "by {name}",
  "workflow.revision_short": "Rev {n}",
  "workflow.not_shared": "Not shared: invite a reviewer or viewer by email.",
  "workflow.working": "Working…",
  "workflow.add_file": "Add file",
  "workflow.expand": "Expand details",
  "workflow.collapse": "Collapse details",
  "workflow.export_record_of": "Export record {ref}",
  "workflow.remove_access": "Remove access for {email}",
  "workflow.download_file": "Download {name}",
  "workflow.file_link": "Get link for {name}",
  "workflow.delete_file": "Delete {name}",
};

/** Translate a `workflow.*` key, falling back to its English wording, and
 * fill `{placeholders}`. */
function workflowText(
  t: (key: string) => string,
  key: string,
  vars: Record<string, string | number> = {},
): string {
  const found = t(key);
  let text = found === key ? (WORKFLOW_EN[key] ?? key) : found;
  for (const [name, value] of Object.entries(vars))
    text = text.split(`{${name}}`).join(String(value));
  return text;
}

function StatusBadge({ status }: { status: WorkflowStatus }) {
  const { t } = useLanguage();
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[status]}`}
    >
      {workflowText(t, `workflow.status.${status}`)}
    </span>
  );
}

function PriorityDot({ priority }: { priority: WorkflowPriority }) {
  const { t } = useLanguage();
  const label = workflowText(t, `workflow.priority.${priority}`);
  return (
    <span
      aria-label={workflowText(t, "workflow.priority_label", {
        priority: label,
      })}
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${PRIORITY_STYLES[priority]}`}
    >
      {label}
    </span>
  );
}

interface WorkflowTabProps {
  projectId: string;
  currency: string;
}

interface NewDocForm {
  doc_type: WorkflowDocType;
  title: string;
  description: string;
  priority: WorkflowPriority;
  assignee: string;
  due_date: string;
  amount: string;
}

const emptyForm: NewDocForm = {
  doc_type: "rfi",
  title: "",
  description: "",
  priority: "normal",
  assignee: "",
  due_date: "",
  amount: "",
};

export function WorkflowTab({ projectId, currency }: WorkflowTabProps) {
  const { t } = useLanguage();
  const [docs, setDocs] = useState<WorkflowDocument[] | null>(null);
  const [filter, setFilter] = useState<WorkflowDocType | "all">("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [events, setEvents] = useState<Record<string, WorkflowEvent[]>>({});
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<NewDocForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [emailNotify, setEmailNotify] = useState<boolean | null>(null);
  const [pushConfigured, setPushConfigured] = useState<boolean | null>(null);
  const [pushEnabled, setPushEnabled] = useState<boolean | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushNote, setPushNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The list read failed and nothing has loaded yet: say so instead of
  // "No workflow items yet", which reads as an empty project.
  const [loadFailed, setLoadFailed] = useState(false);
  // Documents whose audit trail could not be read.
  const [eventsFailed, setEventsFailed] = useState<Record<string, boolean>>({});
  const [participants, setParticipants] = useState<
    Record<string, WorkflowParticipant[]>
  >({});
  const [shareEmail, setShareEmail] = useState("");
  const [shareRole, setShareRole] =
    useState<WorkflowParticipantRole>("reviewer");
  const [shareBusy, setShareBusy] = useState(false);
  const [attachments, setAttachments] = useState<
    Record<string, WorkflowAttachment[]>
  >({});
  const [attachBusy, setAttachBusy] = useState(false);

  const now = useMemo(() => new Date().toISOString(), []);

  // Counts list reads, so only the newest one is shown. Switching project
  // while a slow read for the previous one is out must not paint that
  // project's items (or its error) under the new one.
  const loadSeq = useRef(0);
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setBusy(true);
    try {
      const list = await fetchProjectWorkflowDocuments(projectId);
      if (seq !== loadSeq.current) return;
      setDocs(list);
      setError(null);
      setLoadFailed(false);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setLoadFailed(true);
      setError(
        e instanceof Error ? e.message : "Failed to load workflow items",
      );
    } finally {
      if (seq === loadSeq.current) setBusy(false);
    }
  }, [projectId]);

  // A different project starts from a clean slate: nothing from the last
  // one (items, open card, history, drafts) carries over.
  useEffect(() => {
    setDocs(null);
    setLoadFailed(false);
    setError(null);
    setExpanded(null);
    setEvents({});
    setEventsFailed({});
    setParticipants({});
    setAttachments({});
    setCommentDraft("");
    setShareEmail("");
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  // Honest disclosure: are email notifications configured at
  // all? (Resend key active — build-time env or Integration
  // Center paste. Raw keys are never visible here.)
  useEffect(() => {
    let cancelled = false;
    isEmailNotifyActive()
      .then((active) => {
        if (!cancelled) setEmailNotify(active);
      })
      .catch(() => {
        if (!cancelled) setEmailNotify(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Honest disclosure for push: are VAPID keys configured at
  // all, and is THIS browser subscribed? Both can be false.
  useEffect(() => {
    let cancelled = false;
    isPushNotifyActive()
      .then((active) => {
        if (!cancelled) setPushConfigured(active);
      })
      .catch(() => {
        if (!cancelled) setPushConfigured(false);
      });
    if (isWorkflowPushSupported()) {
      isWorkflowPushEnabled()
        .then((enabled) => {
          if (!cancelled) setPushEnabled(enabled);
        })
        .catch(() => {
          if (!cancelled) setPushEnabled(false);
        });
    } else {
      setPushEnabled(false);
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const togglePush = useCallback(async () => {
    setPushBusy(true);
    setPushNote(null);
    try {
      if (pushEnabled) {
        await unsubscribeWorkflowPush();
        setPushEnabled(false);
        setPushNote("Push disabled on this browser");
      } else {
        const outcome = await subscribeWorkflowPush();
        if (outcome.ok) {
          setPushEnabled(true);
          setPushNote("This browser will receive workflow push alerts");
        } else if (outcome.reason === "not configured") {
          setPushConfigured(false);
          setPushNote("Push is not configured yet — see FRELUX settings");
        } else if (outcome.reason === "denied") {
          setPushNote(
            "Browser blocked notifications — allow them in site settings",
          );
        } else if (outcome.reason === "unsupported") {
          setPushEnabled(false);
          setPushNote("This browser does not support Web Push");
        } else {
          setPushNote(outcome.detail ?? "Push subscription failed");
        }
      }
    } finally {
      setPushBusy(false);
    }
  }, [pushEnabled]);

  const visible = useMemo(
    () => (docs ?? []).filter((d) => filter === "all" || d.doc_type === filter),
    [docs, filter],
  );
  const summary = useMemo(() => summarize(docs ?? [], now), [docs, now]);

  /**
   * (Re)read one document's audit trail. Until it answers the trail shows
   * "Loading history…"; a failed read says so with Try again, rather than
   * leaving the loading line up for good.
   */
  async function loadEvents(id: string) {
    setEvents((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setEventsFailed((prev) => ({ ...prev, [id]: false }));
    try {
      const list = await fetchWorkflowEvents(id);
      setEvents((prev) => ({ ...prev, [id]: list }));
    } catch {
      setEventsFailed((prev) => ({ ...prev, [id]: true }));
    }
  }

  async function openDocument(id: string) {
    if (expanded === id) {
      setExpanded(null);
      return;
    }
    // Drafts belong to the document they were typed on: a note or invite
    // typed on one card must not be posted to the next one opened.
    setCommentDraft("");
    setShareEmail("");
    setExpanded(id);
    if (!events[id]) await loadEvents(id);
    if (!participants[id]) {
      try {
        const list = await listWorkflowParticipants(id);
        setParticipants((prev) => ({ ...prev, [id]: list }));
      } catch {
        setParticipants((prev) => ({ ...prev, [id]: [] }));
      }
    }
    if (!attachments[id]) {
      try {
        const list = await listWorkflowAttachments(id);
        setAttachments((prev) => ({ ...prev, [id]: list }));
      } catch {
        setAttachments((prev) => ({ ...prev, [id]: [] }));
      }
    }
  }

  async function refreshParticipants(documentId: string) {
    try {
      const list = await listWorkflowParticipants(documentId);
      setParticipants((prev) => ({ ...prev, [documentId]: list }));
    } catch {
      setParticipants((prev) => ({ ...prev, [documentId]: [] }));
    }
  }

  async function onInvite(doc: WorkflowDocument) {
    const email = shareEmail.trim();
    if (!email) return;
    setShareBusy(true);
    setError(null);
    try {
      await inviteWorkflowParticipant(doc, email, shareRole);
      setShareEmail("");
      await refreshParticipants(doc.id);
      // The invite lands in the audit trail as a comment: reload it.
      await loadEvents(doc.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Share failed");
    } finally {
      setShareBusy(false);
    }
  }

  async function onUnshare(doc: WorkflowDocument, email: string) {
    setShareBusy(true);
    setError(null);
    try {
      await removeWorkflowParticipant(doc, email);
      await refreshParticipants(doc.id);
      await loadEvents(doc.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Removal failed");
    } finally {
      setShareBusy(false);
    }
  }

  async function refreshAttachments(documentId: string) {
    try {
      const list = await listWorkflowAttachments(documentId);
      setAttachments((prev) => ({ ...prev, [documentId]: list }));
    } catch {
      setAttachments((prev) => ({ ...prev, [documentId]: [] }));
    }
  }

  async function onUpload(doc: WorkflowDocument, file: File) {
    setAttachBusy(true);
    setError(null);
    try {
      await uploadWorkflowAttachment(doc, file);
      await refreshAttachments(doc.id);
      // The upload lands in the audit trail; refresh it.
      await loadEvents(doc.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setAttachBusy(false);
    }
  }

  async function onDeleteAttachment(
    doc: WorkflowDocument,
    attachment: WorkflowAttachment,
  ) {
    if (
      !window.confirm(
        t("Delete {name} from this record?").replace(
          "{name}",
          attachment.file_name,
        ),
      )
    )
      return;
    setAttachBusy(true);
    setError(null);
    try {
      await deleteWorkflowAttachment(doc, attachment);
      await refreshAttachments(doc.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Removal failed");
    } finally {
      setAttachBusy(false);
    }
  }

  async function onDownloadAttachment(attachment: WorkflowAttachment) {
    try {
      const url = await getAttachmentUrl(attachment);
      window.open(url, "_blank", "noopener");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    }
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    // A change-order amount is money: refuse a negative or unreadable one
    // instead of storing it (the number box's min="0" is only a hint).
    const amountText = form.amount.trim();
    const amount =
      form.doc_type === "change_order" && amountText !== ""
        ? Number(amountText)
        : null;
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
      setError(t("Enter an amount of 0 or more."));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createWorkflowDocument({
        project_id: projectId,
        doc_type: form.doc_type,
        title: form.title.trim(),
        description: form.description.trim() || null,
        priority: form.priority,
        assignee: form.assignee.trim() || null,
        due_date: form.due_date || null,
        amount,
        currency,
      });
      setForm(emptyForm);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create item");
    } finally {
      setSaving(false);
    }
  }

  async function onTransition(doc: WorkflowDocument, to: WorkflowStatus) {
    setSaving(true);
    setError(null);
    try {
      await transitionWorkflowDocument(doc, to);
      await load();
      // The change is now in the audit trail. The old code dropped the
      // trail and put back an empty list, so an open card showed
      // "Loading history…" for good and hid the event just recorded.
      await loadEvents(doc.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transition failed");
    } finally {
      setSaving(false);
    }
  }

  async function onComment(doc: WorkflowDocument) {
    if (!commentDraft.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const note = commentDraft.trim();
      await addWorkflowComment(doc, note);
      setCommentDraft("");
      const optimistic: WorkflowEvent = {
        id: `local-${Date.now()}`,
        document_id: doc.id,
        event_type: "comment",
        from_status: null,
        to_status: null,
        actor: "owner",
        note,
        created_at: new Date().toISOString(),
      };
      setEvents((prev) => ({
        ...prev,
        [doc.id]: [...(prev[doc.id] ?? []), optimistic],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comment failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryTile
          icon={<ClipboardCheck className="h-4 w-4" />}
          label="RFIs needing action"
          value={summary.rfiOpen}
        />
        <SummaryTile
          icon={<ClipboardCheck className="h-4 w-4" />}
          label="Submittals in flight"
          value={summary.submittalOpen}
        />
        <SummaryTile
          icon={<ClipboardCheck className="h-4 w-4" />}
          label="Change orders open"
          value={summary.changeOrderOpen}
        />
        <SummaryTile
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Overdue"
          value={summary.overdue}
          accent={summary.overdue > 0 ? "destructive" : undefined}
        />
      </div>

      {emailNotify !== null && (
        <p
          className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            emailNotify
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "bg-muted text-muted-foreground"
          }`}
          title={
            emailNotify
              ? "Status transitions send a confirmation email to the project owner"
              : "Paste a Resend key in FRELUX settings to enable email notifications"
          }
        >
          <Mail className="h-3.5 w-3.5" aria-hidden />
          {emailNotify
            ? "Email notifications active"
            : "Email notifications not configured"}
        </p>
      )}

      {pushConfigured !== null && pushEnabled !== null && (
        <span className="inline-flex w-fit flex-wrap items-center gap-2">
          <p
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              pushEnabled
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "bg-muted text-muted-foreground"
            }`}
            title={
              pushEnabled
                ? "Status transitions pop up on this browser"
                : !isWorkflowPushSupported()
                  ? "This browser cannot receive Web Push notifications"
                  : pushConfigured
                    ? "Enable push below to receive workflow alerts on this browser"
                    : "Paste VAPID keys in FRELUX settings to enable push notifications"
            }
          >
            <Bell className="h-3.5 w-3.5" aria-hidden />
            {pushEnabled
              ? "Push notifications on"
              : !isWorkflowPushSupported()
                ? "Push not supported on this browser"
                : pushConfigured
                  ? "Push available, not enabled"
                  : "Push notifications not configured"}
          </p>
          {isWorkflowPushSupported() && pushConfigured && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={togglePush}
              disabled={pushBusy}
            >
              {pushBusy
                ? "..."
                : pushEnabled
                  ? "Disable push here"
                  : "Enable push on this browser"}
            </Button>
          )}
        </span>
      )}

      {pushNote && <p className="text-xs text-muted-foreground">{pushNote}</p>}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" /> {t("New workflow item")}
        </button>
        <div
          className="flex flex-wrap gap-1"
          role="tablist"
          aria-label={t("Filter by type")}
        >
          {(["all", "rfi", "submittal", "change_order"] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                filter === f
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-accent"
              }`}
            >
              {f === "change_order" ? "change orders" : f}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => exportWorkflowDocumentsCsv(docs ?? [], projectId)}
          disabled={!docs || docs.length === 0}
          aria-label={t("Export workflow CSV")}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm text-muted-foreground hover:bg-accent disabled:opacity-50"
        >
          <FileDown className="h-4 w-4" />
          {t("Export CSV")}
        </button>
        <button
          type="button"
          onClick={load}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm text-muted-foreground hover:bg-accent disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
          {t("Refresh")}
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <form
          onSubmit={onCreate}
          className="grid gap-3 rounded-xl border bg-card p-5 shadow-sm sm:grid-cols-2"
        >
          <label className="text-sm sm:col-span-2">
            <span className="font-medium">{t("Type")}</span>
            <select
              value={form.doc_type}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  doc_type: e.target.value as WorkflowDocType,
                }))
              }
              className="mt-1 w-full rounded-md border bg-background px-3 py-2"
            >
              <option value="rfi">RFI — request for information</option>
              <option value="submittal">Submittal — for review/approval</option>
              <option value="change_order">
                Change order — cost/scope change
              </option>
            </select>
          </label>
          <label className="text-sm sm:col-span-2">
            <span className="font-medium">{t("Title")}</span>
            <input
              required
              value={form.title}
              onChange={(e) =>
                setForm((f) => ({ ...f, title: e.target.value }))
              }
              placeholder={
                form.doc_type === "rfi"
                  ? "Clarify slab thickness in zone B"
                  : form.doc_type === "submittal"
                    ? "Tile samples for master bath"
                    : "Add waterproofing to terrace slab"
              }
              className="mt-1 w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
          <label className="text-sm sm:col-span-2">
            <span className="font-medium">{t("Description")}</span>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              className="mt-1 w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="font-medium">{t("Priority")}</span>
            <select
              value={form.priority}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  priority: e.target.value as WorkflowPriority,
                }))
              }
              className="mt-1 w-full rounded-md border bg-background px-3 py-2"
            >
              <option value="low">{t("Low")}</option>
              <option value="normal">{t("Normal")}</option>
              <option value="high">{t("High")}</option>
              <option value="urgent">{t("Urgent")}</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="font-medium">{t("Assign to")}</span>
            <input
              value={form.assignee}
              onChange={(e) =>
                setForm((f) => ({ ...f, assignee: e.target.value }))
              }
              placeholder={t("Site engineer, QS, client…")}
              className="mt-1 w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="font-medium">{t("Due date")}</span>
            <input
              type="date"
              value={form.due_date}
              onChange={(e) =>
                setForm((f) => ({ ...f, due_date: e.target.value }))
              }
              className="mt-1 w-full rounded-md border bg-background px-3 py-2"
            />
          </label>
          {form.doc_type === "change_order" && (
            <label className="text-sm">
              <span className="font-medium">Amount ({currency})</span>
              <input
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={form.amount}
                onChange={(e) =>
                  setForm((f) => ({ ...f, amount: e.target.value }))
                }
                className="mt-1 w-full rounded-md border bg-background px-3 py-2"
              />
            </label>
          )}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={saving || !form.title.trim()}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? "Creating…" : "Create"}
            </button>
          </div>
        </form>
      )}

      {/* Document list */}
      {docs === null ? (
        loadFailed ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <p className="text-sm font-medium">
              {t("Workflow items could not be loaded.")}
            </p>
            <button
              type="button"
              onClick={load}
              disabled={busy}
              className="mt-3 rounded-lg border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
            >
              {t("Try again")}
            </button>
          </div>
        ) : (
          <p
            role="status"
            className="p-6 text-center text-sm text-muted-foreground"
          >
            {t("Loading workflow items…")}
          </p>
        )
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card/50 p-10 text-center">
          <ClipboardCheck className="mx-auto h-8 w-8 text-muted-foreground/60" />
          <p className="mt-3 text-sm font-medium">
            {t(
              filter === "rfi"
                ? "No RFIs yet"
                : filter === "submittal"
                  ? "No submittals yet"
                  : filter === "change_order"
                    ? "No change orders yet"
                    : "No workflow items yet",
            )}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            RFIs, submittals and change orders keep the project auditable —
            every state change is recorded permanently.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((doc) => {
            const overdue = isOverdue(doc.due_date, doc.status, now);
            const next = nextStatuses(doc.doc_type, doc.status);
            const isOpen = expanded === doc.id;
            return (
              <li
                key={doc.id}
                className={`rounded-xl border bg-card p-4 shadow-sm transition-shadow hover:shadow-md ${
                  overdue ? "border-destructive/40" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-semibold tracking-wide">
                        {doc.reference_code}
                      </span>
                      <StatusBadge status={doc.status} />
                      <PriorityDot priority={doc.priority} />
                      {overdue && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
                          <AlertTriangle className="h-3 w-3" /> {t("Overdue")}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 font-semibold">{doc.title}</p>
                    {doc.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {doc.description}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {doc.assignee && <span>To: {doc.assignee}</span>}
                      {doc.due_date && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {new Date(
                            doc.due_date + "T00:00:00",
                          ).toLocaleDateString()}
                        </span>
                      )}
                      {doc.amount != null &&
                        doc.doc_type === "change_order" && (
                          <span className="font-medium text-foreground">
                            {formatByCode(doc.amount, doc.currency ?? currency)}
                          </span>
                        )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {workflowText(t, "workflow.revision_short", {
                          n: doc.revision_no,
                        })}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openDocument(doc.id)}
                    aria-expanded={isOpen}
                    aria-label={workflowText(
                      t,
                      isOpen ? "workflow.collapse" : "workflow.expand",
                    )}
                    className="rounded-lg border p-2 text-muted-foreground hover:bg-accent"
                  >
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {isOpen && (
                  <div className="mt-4 space-y-4 border-t pt-4">
                    {/* Deterministic transition buttons */}
                    {next.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {next.map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={saving}
                            onClick={() => onTransition(doc, s)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors disabled:opacity-50 ${
                              s === "approved" || s === "answered"
                                ? "bg-emerald-600 text-white hover:bg-emerald-600/90 dark:text-white"
                                : s === "rejected"
                                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  : "bg-primary text-primary-foreground hover:bg-primary/90"
                            }`}
                          >
                            {workflowText(t, `workflow.status.${s}`)}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Audit timeline */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t("Audit trail")}
                      </h4>
                      <ol className="mt-2 space-y-2">
                        {(events[doc.id] ?? []).map((ev) => (
                          <li
                            key={ev.id}
                            className="flex items-start gap-2 text-xs"
                          >
                            <span
                              className="mt-1 h-2 w-2 shrink-0 rounded-full"
                              style={{ background: "var(--primary)" }}
                              aria-hidden="true"
                            />
                            <span className="text-muted-foreground">
                              <span className="font-medium text-foreground">
                                {ev.event_type === "transition"
                                  ? `${workflowText(t, `workflow.status.${ev.from_status}`)} → ${workflowText(t, `workflow.status.${ev.to_status}`)}`
                                  : workflowText(
                                      t,
                                      `workflow.event.${ev.event_type}`,
                                    )}
                              </span>{" "}
                              {ev.note ? `· ${ev.note} · ` : "· "}
                              {new Date(ev.created_at).toLocaleString()} ·{" "}
                              {workflowText(t, "workflow.by", {
                                name: ev.actor ?? "",
                              })}
                            </span>
                          </li>
                        ))}
                        {eventsFailed[doc.id] ? (
                          <li
                            role="alert"
                            className="flex items-center gap-2 text-xs text-destructive"
                          >
                            {t("History could not be loaded.")}
                            <button
                              type="button"
                              onClick={() => void loadEvents(doc.id)}
                              className="rounded border px-2 py-0.5 text-foreground hover:bg-accent"
                            >
                              {t("Try again")}
                            </button>
                          </li>
                        ) : !events[doc.id] ? (
                          <li className="text-xs text-muted-foreground">
                            {t("Loading history…")}
                          </li>
                        ) : events[doc.id].length === 0 ? (
                          <li className="text-xs text-muted-foreground">
                            {t("No history recorded yet.")}
                          </li>
                        ) : null}
                      </ol>
                    </div>

                    {/* Export the full record */}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          exportWorkflowAudit(
                            doc,
                            events[doc.id] ?? [],
                            participants[doc.id] ?? [],
                            attachments[doc.id] ?? [],
                          )
                        }
                        aria-label={workflowText(
                          t,
                          "workflow.export_record_of",
                          {
                            ref: doc.reference_code,
                          },
                        )}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-accent"
                      >
                        <FileDown className="h-3.5 w-3.5" />{" "}
                        {t("Export record")}
                      </button>
                    </div>

                    {/* Cross-role handoff / share */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t("Share")}
                      </h4>
                      <ul className="mt-2 space-y-1">
                        {(participants[doc.id] ?? []).map((p) => (
                          <li
                            key={p.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="min-w-0 truncate text-muted-foreground">
                              <span className="font-medium text-foreground">
                                {p.email}
                              </span>{" "}
                              ·{" "}
                              <span
                                className={
                                  p.participant_role === "reviewer"
                                    ? "rounded bg-primary/10 px-1.5 py-0.5 font-medium text-primary"
                                    : "rounded bg-muted px-1.5 py-0.5 font-medium text-muted-foreground"
                                }
                              >
                                {workflowText(
                                  t,
                                  `workflow.role.${p.participant_role}`,
                                )}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => onUnshare(doc, p.email)}
                              disabled={shareBusy}
                              aria-label={workflowText(
                                t,
                                "workflow.remove_access",
                                {
                                  email: p.email,
                                },
                              )}
                              className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-50"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                        {(participants[doc.id] ?? []).length === 0 && (
                          <li className="text-xs text-muted-foreground">
                            {workflowText(t, "workflow.not_shared")}
                          </li>
                        )}
                      </ul>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <input
                          type="email"
                          value={shareEmail}
                          onChange={(e) => setShareEmail(e.target.value)}
                          placeholder="colleague@example.com"
                          aria-label={t("Invite email")}
                          className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm"
                        />
                        <select
                          value={shareRole}
                          onChange={(e) =>
                            setShareRole(
                              e.target.value as WorkflowParticipantRole,
                            )
                          }
                          aria-label={t("Invite role")}
                          className="rounded-md border bg-background px-3 py-2 text-sm"
                        >
                          <option value="reviewer">
                            {workflowText(t, "workflow.role.reviewer")}
                          </option>
                          <option value="viewer">
                            {workflowText(t, "workflow.role.viewer")}
                          </option>
                        </select>
                        <button
                          type="button"
                          onClick={() => onInvite(doc)}
                          disabled={shareBusy || !shareEmail.trim()}
                          className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
                        >
                          <UserPlus className="h-4 w-4" /> {t("Share")}
                        </button>
                      </div>
                    </div>

                    {/* Attachments */}
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t("Attachments")}
                      </h4>
                      <ul className="mt-2 space-y-1">
                        {(attachments[doc.id] ?? []).map((a) => (
                          <li
                            key={a.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => onDownloadAttachment(a)}
                              className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground hover:text-foreground"
                              aria-label={workflowText(
                                t,
                                "workflow.download_file",
                                {
                                  name: a.file_name,
                                },
                              )}
                            >
                              <Paperclip className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate font-medium text-foreground">
                                {a.file_name}
                              </span>
                              <span className="shrink-0">
                                ({Math.max(1, Math.round(a.size_bytes / 1024))}{" "}
                                KB)
                              </span>
                            </button>
                            <span className="flex shrink-0 gap-1">
                              <button
                                type="button"
                                onClick={() => onDownloadAttachment(a)}
                                aria-label={workflowText(
                                  t,
                                  "workflow.file_link",
                                  {
                                    name: a.file_name,
                                  },
                                )}
                                className="rounded p-1 text-muted-foreground hover:bg-accent"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteAttachment(doc, a)}
                                disabled={attachBusy}
                                aria-label={workflowText(
                                  t,
                                  "workflow.delete_file",
                                  {
                                    name: a.file_name,
                                  },
                                )}
                                className="rounded p-1 text-muted-foreground hover:bg-accent disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </span>
                          </li>
                        ))}
                        {(attachments[doc.id] ?? []).length === 0 && (
                          <li className="text-xs text-muted-foreground">
                            {t("No files attached yet.")}
                          </li>
                        )}
                      </ul>
                      <label className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-lg border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50">
                        <Paperclip className="h-4 w-4" />
                        {workflowText(
                          t,
                          attachBusy ? "workflow.working" : "workflow.add_file",
                        )}
                        <input
                          type="file"
                          className="hidden"
                          disabled={attachBusy}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            if (f) void onUpload(doc, f);
                          }}
                        />
                      </label>
                    </div>

                    {/* Comment */}
                    <div className="flex gap-2">
                      <input
                        value={commentDraft}
                        onChange={(e) => setCommentDraft(e.target.value)}
                        placeholder={t("Add a note to the record…")}
                        className="flex-1 rounded-md border bg-background px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => onComment(doc)}
                        disabled={saving || !commentDraft.trim()}
                        className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm hover:bg-accent disabled:opacity-50"
                      >
                        <MessageSquarePlus className="h-4 w-4" /> {t("Note")}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function SummaryTile({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  accent?: "destructive";
}) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p
        className={`mt-2 text-2xl font-semibold ${
          accent === "destructive" && value > 0 ? "text-destructive" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export default WorkflowTab;
