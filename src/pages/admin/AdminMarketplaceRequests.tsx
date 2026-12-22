import { useCallback, useEffect, useRef, useState } from "react";
import {
  Handshake,
  HardHat,
  Mail,
  Phone,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  AdminButton,
  AdminHeader,
  AdminInput,
  AdminTabButton,
  AdminTextarea,
  StateMessage,
} from "@/components/admin/AdminUi";
import { AdminModal } from "@/components/admin/AdminModal";
import AdminPagination from "@/components/admin/AdminPagination";
import { classNames } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n";
import {
  STAFF_NOTE_MAX,
  TRIAGE_NEW_STATUS,
  TRIAGE_STATUS_COLUMN,
  TRIAGE_TABLE,
  isMissingTriageColumns,
  searchFilter,
  statusLabel,
  statusesFor,
  telHref,
  type TriageKind,
} from "@/lib/marketplace/request-triage";

/** A row from either table; fields that one table lacks are undefined. */
interface TriageRow {
  id: string;
  local_ref?: string | null;
  client_name?: string;
  client_email: string;
  territory_name?: string;
  country_code?: string | null;
  trade_needed?: string | null;
  project_budget_estimate?: string | null;
  escrow_required?: boolean;
  status?: string;
  artisan_name?: string;
  artisan_phone?: string;
  artisan_trade?: string | null;
  location_city?: string | null;
  escrow_contract_ref?: string | null;
  verification_status?: string;
  staff_note?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

const STATUS_TONE: Record<string, string> = {
  received: "bg-accent-yellow/20 text-accent-yellow",
  pending_kyc: "bg-accent-yellow/20 text-accent-yellow",
  guild_dispatched: "bg-blue-100 text-blue-700",
  guild_vetting: "bg-blue-100 text-blue-700",
  matched: "bg-accent-green/15 text-accent-green",
  cleared_for_escrow: "bg-accent-green/15 text-accent-green",
  closed: "bg-muted text-muted-foreground",
  rejected: "bg-red-500/10 text-red-600",
};

const statusOf = (kind: TriageKind, row: TriageRow) =>
  (kind === "requests" ? row.status : row.verification_status) ?? "";

const titleOf = (kind: TriageKind, row: TriageRow) =>
  (kind === "requests" ? row.client_name : row.artisan_name) ?? "";

const when = (iso: string) => new Date(iso).toLocaleString();

type Notice = { tone: "error" | "ok"; text: string } | null;

export default function AdminMarketplaceRequests() {
  const { t } = useLanguage();
  const [kind, setKind] = useState<TriageKind>("requests");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<TriageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [newCounts, setNewCounts] = useState<Record<TriageKind, number | null>>(
    { requests: null, nominations: null },
  );
  const [viewing, setViewing] = useState<TriageRow | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [saving, setSaving] = useState<"status" | "note" | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  // Answers to an older query (another tab, page or filter) are dropped, so a
  // slow response can never fill the list with the wrong table's rows.
  const loadSeq = useRef(0);

  const loadNewCounts = useCallback(async () => {
    const kinds: TriageKind[] = ["requests", "nominations"];
    const results = await Promise.all(
      kinds.map((k) =>
        supabase
          .from(TRIAGE_TABLE[k])
          .select("id", { count: "exact", head: true })
          .eq(TRIAGE_STATUS_COLUMN[k], TRIAGE_NEW_STATUS[k]),
      ),
    );
    setNewCounts({
      requests: results[0].error ? null : (results[0].count ?? 0),
      nominations: results[1].error ? null : (results[1].count ?? 0),
    });
  }, []);

  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setLoadError(null);
    let query = supabase
      .from(TRIAGE_TABLE[kind])
      .select("*", { count: "exact" });
    if (statusFilter !== "all") {
      query = query.eq(TRIAGE_STATUS_COLUMN[kind], statusFilter);
    }
    const filter = searchFilter(kind, search);
    if (filter) query = query.or(filter);
    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(page * pageSize, page * pageSize + pageSize - 1);
    if (seq !== loadSeq.current) return;
    if (error) {
      setLoadError(error.message);
      setItems([]);
      setTotal(0);
    } else {
      setItems((data ?? []) as TriageRow[]);
      setTotal(count ?? data?.length ?? 0);
    }
    setLoading(false);
  }, [kind, statusFilter, search, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    loadNewCounts();
  }, [loadNewCounts]);

  function switchKind(next: TriageKind) {
    if (next === kind) return;
    setKind(next);
    setStatusFilter("all");
    setSearch("");
    setSearchDraft("");
    setPage(0);
  }

  function open(row: TriageRow) {
    setViewing(row);
    setNoteDraft(row.staff_note ?? "");
    setNotice(null);
  }

  /** Write one change; the row that comes back is the truth. */
  async function save(
    patch: Record<string, string | null>,
    what: "status" | "note",
  ) {
    if (!viewing || saving) return;
    setSaving(what);
    setNotice(null);
    const { data, error } = await supabase
      .from(TRIAGE_TABLE[kind])
      .update(patch)
      .eq("id", viewing.id)
      .select("*");
    setSaving(null);
    if (error) {
      setNotice({
        tone: "error",
        text:
          what === "note" && isMissingTriageColumns(error)
            ? t(
                "Notes are not available yet: the database update 20261222150000_marketplace_request_triage has not been applied.",
              )
            : `${t("Not saved")}: ${error.message}`,
      });
      return;
    }
    const saved = (data ?? [])[0] as TriageRow | undefined;
    if (!saved) {
      // RLS filters the row out instead of raising an error.
      setNotice({
        tone: "error",
        text: t(
          "Not saved: your account is not allowed to change this, or it has been removed.",
        ),
      });
      return;
    }
    setViewing(saved);
    setNoteDraft(saved.staff_note ?? "");
    setItems((prev) =>
      prev
        .map((row) => (row.id === saved.id ? saved : row))
        .filter(
          (row) =>
            statusFilter === "all" || statusOf(kind, row) === statusFilter,
        ),
    );
    setNotice({
      tone: "ok",
      text:
        what === "status"
          ? `${t("Status changed to")} ${t(statusLabel(kind, statusOf(kind, saved)))}.`
          : t("Note saved."),
    });
    if (what === "status") loadNewCounts();
  }

  const statuses = statusesFor(kind);
  const noteChanged = viewing
    ? noteDraft.trim() !== (viewing.staff_note ?? "").trim()
    : false;
  const filtering = statusFilter !== "all" || search !== "";

  return (
    <>
      <AdminHeader
        title={t("Marketplace Requests")}
        subtitle={t(
          "Match requests and artisan nominations sent from Pro Connect's Request a match page. Visitors are told these are reviewed by hand; nothing here is sent to them automatically.",
        )}
        action={
          <AdminButton
            variant="secondary"
            onClick={() => {
              load();
              loadNewCounts();
            }}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4" /> {t("Refresh")}
          </AdminButton>
        }
      />

      <div
        className="mb-4 flex flex-wrap gap-2"
        role="group"
        aria-label={t("Which list")}
      >
        <AdminTabButton
          variant="pill"
          active={kind === "requests"}
          onClick={() => switchKind("requests")}
        >
          <Handshake className="h-4 w-4" /> {t("Match requests")}
          {newCounts.requests ? (
            <span className="rounded-full bg-accent-yellow/20 px-2 text-xs font-bold text-accent-yellow">
              {newCounts.requests} {t("new")}
            </span>
          ) : null}
        </AdminTabButton>
        <AdminTabButton
          variant="pill"
          active={kind === "nominations"}
          onClick={() => switchKind("nominations")}
        >
          <HardHat className="h-4 w-4" /> {t("Artisan nominations")}
          {newCounts.nominations ? (
            <span className="rounded-full bg-accent-yellow/20 px-2 text-xs font-bold text-accent-yellow">
              {newCounts.nominations} {t("new")}
            </span>
          ) : null}
        </AdminTabButton>
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label={t("Filter by status")}
        >
          <AdminTabButton
            variant="filter"
            active={statusFilter === "all"}
            onClick={() => {
              setStatusFilter("all");
              setPage(0);
            }}
          >
            {t("All")}
          </AdminTabButton>
          {statuses.map((s) => (
            <AdminTabButton
              key={s.value}
              variant="filter"
              active={statusFilter === s.value}
              onClick={() => {
                setStatusFilter(s.value);
                setPage(0);
              }}
            >
              {t(s.label)}
            </AdminTabButton>
          ))}
        </div>
        <form
          role="search"
          className="flex w-full gap-2 lg:w-96"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(searchDraft.trim());
            setPage(0);
          }}
        >
          <AdminInput
            type="search"
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder={
              kind === "requests"
                ? t("Name, email, territory or trade")
                : t("Name, phone, email, city or trade")
            }
            aria-label={t("Search")}
          />
          <AdminButton type="submit" variant="secondary">
            <Search className="h-4 w-4" /> {t("Search")}
          </AdminButton>
          {search && (
            <AdminButton
              variant="secondary"
              onClick={() => {
                setSearch("");
                setSearchDraft("");
                setPage(0);
              }}
            >
              <X className="h-4 w-4" /> {t("Clear")}
            </AdminButton>
          )}
        </form>
      </div>

      {loadError ? (
        <StateMessage
          type="error"
          title={t("Could not load")}
          message={loadError}
          action={
            <AdminButton variant="secondary" onClick={() => load()}>
              {t("Try again")}
            </AdminButton>
          }
        />
      ) : loading ? (
        <StateMessage
          type="loading"
          title={t("Loading…")}
          message={t("Fetching saved submissions.")}
        />
      ) : items.length === 0 ? (
        <StateMessage
          type="empty"
          title={filtering ? t("Nothing matches") : t("Nothing submitted yet")}
          message={
            filtering
              ? t("Try another status or search.")
              : kind === "requests"
                ? t(
                    "Requests sent from the Request a match page will appear here.",
                  )
                : t(
                    "Artisans nominated from the Request a match page will appear here.",
                  )
          }
        />
      ) : (
        <ul className="space-y-2" aria-label={t("Submissions")}>
          {items.map((row) => {
            const status = statusOf(kind, row);
            return (
              <li key={row.id} className="card p-3">
                <button
                  type="button"
                  onClick={() => open(row)}
                  aria-label={`${t("Open")} ${titleOf(kind, row)}`}
                  className="flex w-full min-w-0 flex-col gap-1 text-left sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-bold text-foreground">
                        {titleOf(kind, row)}
                      </span>
                      <span
                        data-status={status}
                        className={classNames(
                          "rounded-full px-2 py-0.5 text-xs font-semibold",
                          STATUS_TONE[status] ?? STATUS_TONE.closed,
                        )}
                      >
                        {t(statusLabel(kind, status))}
                      </span>
                      {row.staff_note ? (
                        <span className="text-xs text-muted-foreground">
                          {t("has note")}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {kind === "requests"
                        ? [
                            row.trade_needed || t("Trade not given"),
                            row.territory_name,
                            row.country_code,
                            row.client_email,
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : [
                            row.artisan_trade || t("Trade not given"),
                            row.location_city,
                            row.artisan_phone,
                            `${t("nominated by")} ${row.client_email}`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {when(row.created_at)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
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
          onClose={() => setViewing(null)}
          title={titleOf(kind, viewing)}
          description={
            kind === "requests" ? t("Match request") : t("Artisan nomination")
          }
          maxWidth="max-w-2xl"
        >
          <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
            {(kind === "requests"
              ? [
                  [t("Client"), viewing.client_name],
                  [t("Email"), viewing.client_email],
                  [
                    t("Territory"),
                    [viewing.territory_name, viewing.country_code]
                      .filter(Boolean)
                      .join(" · "),
                  ],
                  [t("Trade needed"), viewing.trade_needed || t("Not given")],
                  [
                    t("Budget (as typed)"),
                    viewing.project_budget_estimate || t("Not given"),
                  ],
                  [
                    t("Asked about escrow"),
                    viewing.escrow_required ? t("Yes") : t("No"),
                  ],
                ]
              : [
                  [t("Artisan"), viewing.artisan_name],
                  [t("Phone"), viewing.artisan_phone],
                  [t("Trade"), viewing.artisan_trade || t("Not given")],
                  [t("City"), viewing.location_city || t("Not given")],
                  [t("Nominated by"), viewing.client_email],
                  [
                    t("Contract reference"),
                    viewing.escrow_contract_ref || t("Not given"),
                  ],
                ]
            )
              .concat([
                [t("Received"), when(viewing.created_at)],
                [t("Reference"), viewing.local_ref || viewing.id],
              ])
              .map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="font-semibold text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="break-words text-foreground">{value}</dd>
                </div>
              ))}
          </dl>

          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`mailto:${viewing.client_email}?subject=${encodeURIComponent(
                kind === "requests"
                  ? "Your FRELUX Pro Connect match request"
                  : "Your FRELUX artisan nomination",
              )}`}
            >
              <AdminButton variant="secondary">
                <Mail className="h-4 w-4" />{" "}
                {kind === "requests" ? t("Email client") : t("Email nominator")}
              </AdminButton>
            </a>
            {kind === "nominations" && telHref(viewing.artisan_phone ?? "") && (
              <a href={telHref(viewing.artisan_phone ?? "") ?? undefined}>
                <AdminButton variant="secondary">
                  <Phone className="h-4 w-4" /> {t("Call artisan")}
                </AdminButton>
              </a>
            )}
          </div>

          <fieldset className="mt-5" disabled={saving !== null}>
            <legend className="mb-2 text-sm font-semibold text-foreground">
              {t("Status")}
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {statuses.map((s) => {
                const current = statusOf(kind, viewing) === s.value;
                return (
                  <AdminTabButton
                    key={s.value}
                    variant="filter"
                    active={current}
                    onClick={() => {
                      if (!current) {
                        save(
                          { [TRIAGE_STATUS_COLUMN[kind]]: s.value },
                          "status",
                        );
                      }
                    }}
                  >
                    {t(s.label)}
                  </AdminTabButton>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {t(
                statuses.find((s) => s.value === statusOf(kind, viewing))
                  ?.hint ?? "",
              )}
            </p>
          </fieldset>

          <div className="mt-5">
            <label
              htmlFor="triage-note"
              className="mb-1.5 block text-sm font-semibold text-foreground"
            >
              {t("Staff note (not shown to the visitor)")}
            </label>
            <AdminTextarea
              id="triage-note"
              rows={4}
              maxLength={STAFF_NOTE_MAX}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              disabled={saving !== null}
            />
            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {noteDraft.length} / {STAFF_NOTE_MAX}
                {viewing.reviewed_at
                  ? ` · ${t("Last changed")} ${when(viewing.reviewed_at)}`
                  : ""}
              </span>
              <AdminButton
                variant="secondary"
                disabled={!noteChanged || saving !== null}
                onClick={() =>
                  save({ staff_note: noteDraft.trim() || null }, "note")
                }
              >
                {saving === "note" ? t("Saving…") : t("Save note")}
              </AdminButton>
            </div>
          </div>

          {(notice || saving === "status") && (
            <p
              role={notice?.tone === "error" ? "alert" : "status"}
              className={classNames(
                "mt-4 rounded-lg p-3 text-sm",
                notice?.tone === "error"
                  ? "border border-red-200 bg-red-50 text-red-700"
                  : "bg-muted/60 text-foreground",
              )}
            >
              {saving === "status" ? t("Saving…") : notice?.text}
            </p>
          )}
        </AdminModal>
      )}
    </>
  );
}
