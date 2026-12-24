import { useCallback, useEffect, useRef, useState } from "react";
import { Mail, Trash2, CheckCircle2, Archive } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  AdminHeader,
  AdminButton,
  StateMessage,
  AdminIconButton,
} from "@/components/admin/AdminUi";
import { AdminModal } from "@/components/admin/AdminModal";
import AdminPagination from "@/components/admin/AdminPagination";
import { classNames } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n";

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
}

const STATUS_STYLES: Record<string, string> = {
  new: "bg-accent-yellow/20 text-accent-yellow",
  read: "bg-blue-100 text-blue-700",
  replied: "bg-accent-green/15 text-accent-green",
  archived: "bg-muted text-muted-foreground",
};

/** Errors from PostgREST are plain objects; thrown fetch failures are Errors. */
function messageOf(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) {
    const m = (err as { message?: unknown }).message;
    if (typeof m === "string" && m) return m;
  }
  return "Unknown error";
}

function replyHref(email: string, subject: string): string {
  // Both parts come from the public form: encode them so an address with
  // "+" or "?" or a subject with "&" cannot break or add mailto fields.
  return `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(
    `Re: ${subject}`,
  )}`;
}

export default function AdminContactMessages() {
  const { t } = useLanguage();
  const [items, setItems] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [viewing, setViewing] = useState<ContactMessage | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const busyRef = useRef(new Set<string>());
  // Server-side pagination - the inbox grows with every form submission.
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  // Which message the dialog shows, read by writes that finish later.
  const viewingIdRef = useRef<string | null>(null);
  viewingIdRef.current = viewing?.id ?? null;
  // A slow read for an earlier page must not land over a later one.
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setError(null);
    setLoadFailed(false);
    try {
      const [list, count] = await Promise.all([
        supabase
          .from("contact_messages")
          .select("*")
          .order("created_at", { ascending: false })
          .range(page * pageSize, page * pageSize + pageSize - 1),
        supabase
          .from("contact_messages")
          .select("*", { count: "exact", head: true }),
      ]);
      if (seq !== loadSeq.current) return;
      if (list.error) {
        // Keep what was on screen rather than presenting an empty inbox.
        setError(`Could not load messages: ${list.error.message}`);
        setLoadFailed(true);
        return;
      }
      const rows = (list.data ?? []) as ContactMessage[];
      setItems(rows);
      if (count.error) {
        setError(`Could not count messages: ${count.error.message}`);
        setTotal(page * pageSize + rows.length);
      } else {
        setTotal(count.count ?? page * pageSize + rows.length);
      }
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(`Could not load messages: ${messageOf(err)}`);
      setLoadFailed(true);
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateStatus(id: string, status: string) {
    if (busyRef.current.has(id)) return;
    busyRef.current.add(id);
    setBusyId(id);
    setDialogError(null);
    setError(null);
    const report = (msg: string) => {
      // Shown inside the dialog when it is open for this message (the page
      // banner sits behind the modal), otherwise on the page.
      if (viewingIdRef.current === id) setDialogError(msg);
      else setError(msg);
    };
    try {
      const { data, error } = await supabase
        .from("contact_messages")
        .update({ status })
        .eq("id", id)
        .select("id");
      if (error) {
        report(`Status not saved: ${error.message}`);
        return;
      }
      if (!data || data.length === 0) {
        // Row-level security refuses an update with no error and no rows.
        report(
          "Status not saved: the database did not change this message. Check that you are still signed in as an admin.",
        );
        return;
      }
      setItems((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
      setViewing((prev) => (prev && prev.id === id ? { ...prev, status } : prev));
    } catch (err) {
      report(`Status not saved: ${messageOf(err)}`);
    } finally {
      busyRef.current.delete(id);
      setBusyId((prev) => (prev === id ? null : prev));
    }
  }

  async function del(item: ContactMessage) {
    const { id } = item;
    if (busyRef.current.has(id)) return;
    if (!confirm("Delete this message? This cannot be undone.")) return;
    busyRef.current.add(id);
    setBusyId(id);
    setError(null);
    try {
      const { data, error } = await supabase
        .from("contact_messages")
        .delete()
        .eq("id", id)
        .select("id");
      if (error) {
        setError(`"${item.subject}" was not deleted: ${error.message}`);
        return;
      }
      if (!data || data.length === 0) {
        setError(
          `"${item.subject}" was not deleted: the database did not remove it. Check that you are still signed in as an admin.`,
        );
        return;
      }
      setViewing(null);
      // Re-read so the total is right and the next message moves up; step back
      // a page when this one is now past the end.
      const remaining = Math.max(0, total - 1);
      const lastPage = Math.max(0, Math.ceil(remaining / pageSize) - 1);
      if (page > lastPage) setPage(lastPage);
      else await load();
    } catch (err) {
      setError(`"${item.subject}" was not deleted: ${messageOf(err)}`);
    } finally {
      busyRef.current.delete(id);
      setBusyId((prev) => (prev === id ? null : prev));
    }
  }

  return (
    <>
      <AdminHeader
        title={t("Contact Messages")}
        subtitle={t("Submissions from the public contact form.")}
      />
      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <span>{error}</span>
          {loadFailed && (
            <AdminButton variant="secondary" onClick={() => void load()}>
              {t("Try again")}
            </AdminButton>
          )}
        </div>
      )}
      {loading ? (
        <StateMessage
          type="loading"
          title={t("Loading…")}
          message="Fetching contact messages."
        />
      ) : items.length === 0 && loadFailed ? null : items.length === 0 ? (
        <StateMessage
          type="empty"
          title={t("No messages")}
          message="Contact form submissions will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="card p-3">
              <div className="flex min-w-0 items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-foreground truncate">
                      {item.subject}
                    </h3>
                    <span
                      className={classNames(
                        "rounded-full px-2 py-0.5 text-xs font-semibold capitalize",
                        STATUS_STYLES[item.status] ?? STATUS_STYLES.new,
                      )}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground dark:text-muted-foreground">
                    {item.name} · {item.email} ·{" "}
                    {new Date(item.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <AdminButton
                  variant="secondary"
                  aria-label={`${t("View")}: ${item.subject}`}
                  onClick={() => {
                    setDialogError(null);
                    viewingIdRef.current = item.id;
                    setViewing(item);
                    if (item.status === "new") void updateStatus(item.id, "read");
                  }}
                >
                  <Mail className="h-3.5 w-3.5" /> {t("View")}
                </AdminButton>
                <AdminIconButton
                  variant="danger"
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void del(item)}
                  aria-label={`${t("Delete message")}: ${item.subject}`}
                >
                  <Trash2 className="h-4 w-4" />
                </AdminIconButton>
              </div>
            </div>
          ))}
        </div>
      )}
      <AdminPagination
        page={page}
        pageSize={pageSize}
        total={total}
        loading={loading}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(0);
        }}
      />
      {viewing && (
        <AdminModal
          open
          onClose={() => {
            setViewing(null);
            setDialogError(null);
          }}
          title={viewing.subject}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-1 text-sm text-muted-foreground dark:text-muted-foreground">
            <p>
              <span className="font-semibold text-card-foreground dark:text-muted-foreground/80">
                From:
              </span>{" "}
              {viewing.name} ({viewing.email})
            </p>
            <p>
              <span className="font-semibold text-card-foreground dark:text-muted-foreground/80">
                Date:
              </span>{" "}
              {new Date(viewing.created_at).toLocaleString()}
            </p>
          </div>
          <div className="mt-4 whitespace-pre-wrap rounded-lg bg-muted/50 p-4 text-sm text-card-foreground dark:bg-card-foreground/90 dark:text-muted-foreground/60">
            {viewing.message}
          </div>
          {dialogError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {dialogError}
            </div>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            <a
              href={replyHref(viewing.email, viewing.subject)}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Mail className="h-4 w-4" aria-hidden="true" /> {t("Reply by email")}
            </a>
            {viewing.status !== "replied" && (
              <AdminButton
                variant="secondary"
                disabled={busyId === viewing.id}
                onClick={() => void updateStatus(viewing.id, "replied")}
              >
                <CheckCircle2 className="h-4 w-4" /> {t("Mark replied")}
              </AdminButton>
            )}
            {viewing.status !== "archived" && (
              <AdminButton
                variant="secondary"
                disabled={busyId === viewing.id}
                onClick={() => void updateStatus(viewing.id, "archived")}
              >
                <Archive className="h-4 w-4" /> {t("Archive")}
              </AdminButton>
            )}
          </div>
        </AdminModal>
      )}
    </>
  );
}
