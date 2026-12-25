/**
 * Admin › Site Notifications
 *
 * Where an admin sets the notices the site sends by itself: price changes
 * over a threshold, newly published features and repeating reminders, plus
 * one-off notices written by hand and the list of everything published.
 *
 * The rules are rows in site_notification_rules; the database publishes from
 * them (price and feature triggers, an hourly reminder job), so nothing here
 * has to stay open for automations to run.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BellRing,
  CalendarClock,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Tag,
  Trash2,
  FlaskConical,
} from "lucide-react";
import {
  AdminButton,
  AdminCard,
  AdminField,
  AdminHeader,
  AdminInput,
  AdminSelect,
  AdminTabButton,
  AdminTextarea,
  StateMessage,
  Toggle,
} from "@/components/admin/AdminUi";
import { AdminModal } from "@/components/admin/AdminModal";
import { useAuthSafe } from "@/lib/auth";
import { useToast } from "@/components/ui/Toast";
import {
  AUDIENCE_LABELS,
  CATEGORY_LABELS,
  KIND_LABELS,
  PLACEHOLDERS,
  SOURCE_LABELS,
  UPDATE_CATEGORIES,
  composeToRow,
  describeRule,
  draftToRow,
  fromLocalInput,
  nextReminderAt,
  noticeStatus,
  parseMarkets,
  presetRule,
  renderTemplate,
  sampleVars,
  testNoticeRow,
  toDraft,
  toLocalInput,
  validateCompose,
  validateRule,
  type ComposeDraft,
  type NoticeAudience,
  type NoticeCategory,
  type NoticeStatus,
  type RuleDraft,
  type RuleErrors,
  type RuleKind,
  type SiteNotice,
  type SiteNotificationRule,
  type UpdateCategory,
} from "@/lib/site-notifications/rules";
import {
  deleteNotice,
  deleteRule,
  endNotice,
  insertNotice,
  listNotices,
  listRules,
  publishReminderNow,
  saveRule,
  setRuleEnabled,
} from "@/lib/site-notifications/client";
import { announceSiteNoticesChanged } from "@/lib/site-notifications/delivery";

type Tab = "automations" | "compose" | "published";

const KIND_ICONS: Record<RuleKind, typeof Tag> = {
  price_change: Tag,
  feature_release: Sparkles,
  reminder: CalendarClock,
};

function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "never";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "never";
  return new Date(t).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function NoticePreview({
  title,
  body,
  href,
  banner,
  bell,
}: {
  title: string;
  body: string;
  href: string | null;
  banner: boolean;
  bell: boolean;
}) {
  return (
    <div
      className="admin-inset rounded-xl p-4"
      aria-label="Preview"
      role="region"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Preview
        {banner && bell ? " · banner and bell" : banner ? " · banner" : bell ? " · bell" : ""}
      </p>
      <p className="mt-2 text-sm">
        <span className="font-semibold text-foreground" data-testid="preview-title">
          {title || "Your title"}
        </span>
        {body && <span className="text-muted-foreground"> {body}</span>}
        {href && <span className="text-primary"> Find out more → {href}</span>}
      </p>
    </div>
  );
}

function ChannelToggles({
  banner,
  bell,
  onBanner,
  onBell,
  error,
}: {
  banner: boolean;
  bell: boolean;
  onBanner: (v: boolean) => void;
  onBell: (v: boolean) => void;
  error?: string;
}) {
  return (
    <div>
      <div className="flex flex-wrap gap-5">
        <Toggle checked={banner} onChange={onBanner} label="Show in the banner" />
        <Toggle checked={bell} onChange={onBell} label="Show in the bell" />
      </div>
      {error && (
        <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- editor

function RuleEditor({
  initial,
  onCancel,
  onSaved,
}: {
  initial: RuleDraft;
  onCancel: () => void;
  onSaved: (rule: SiteNotificationRule) => void;
}) {
  const [draft, setDraft] = useState<RuleDraft>(initial);
  const [marketsText, setMarketsText] = useState(
    (initial.markets ?? []).join(", "),
  );
  const [errors, setErrors] = useState<RuleErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const set = <K extends keyof RuleDraft>(key: K, value: RuleDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const vars = sampleVars(draft.kind);
  const save = async () => {
    const next = { ...draft, markets: parseMarkets(marketsText) };
    const found = validateRule(next);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setSaveError(null);
    const { data, error } = await saveRule(next.id, draftToRow(next));
    setSaving(false);
    if (error || !data) {
      setSaveError(error ?? "The rule was not saved.");
      return;
    }
    onSaved(data);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Rule name" error={errors.name} required>
          <AdminInput
            value={draft.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </AdminField>
        <AdminField label="Category">
          <AdminSelect
            value={draft.category}
            onChange={(e) => set("category", e.target.value as NoticeCategory)}
          >
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
      </div>

      <Toggle
        checked={draft.enabled}
        onChange={(v) => set("enabled", v)}
        label={draft.enabled ? "On: runs by itself" : "Off: saved but not running"}
        srLabel="Rule switched on"
      />

      {draft.kind === "price_change" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField
            label="Threshold (%)"
            hint="A price moving this much or more, up or down, counts."
            error={errors.threshold_pct}
          >
            <AdminInput
              type="number"
              min={0.1}
              step="0.1"
              aria-label="Threshold (%)"
              value={draft.threshold_pct ?? 0}
              onChange={(e) => set("threshold_pct", Number(e.target.value))}
            />
          </AdminField>
          <AdminField
            label="Markets"
            hint="Comma separated, e.g. Nigeria, Ghana. Empty means every market."
          >
            <AdminInput
              value={marketsText}
              onChange={(e) => setMarketsText(e.target.value)}
            />
          </AdminField>
        </div>
      )}

      {draft.kind === "feature_release" && (
        <fieldset>
          <legend className="text-[13px] font-semibold text-foreground">
            Announce these product updates
          </legend>
          <p className="text-xs text-muted-foreground">
            None ticked means every published update.
          </p>
          <div className="mt-2 flex flex-wrap gap-4">
            {UPDATE_CATEGORIES.map((cat) => {
              const on = draft.update_categories?.includes(cat) ?? false;
              return (
                <label key={cat} className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => {
                      const current = new Set(draft.update_categories ?? []);
                      if (on) current.delete(cat);
                      else current.add(cat);
                      set(
                        "update_categories",
                        current.size ? ([...current] as UpdateCategory[]) : null,
                      );
                    }}
                  />
                  <span className="capitalize">{cat}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {draft.kind === "reminder" && (
        <AdminField
          label="Repeat every (days)"
          error={errors.cadence_days}
        >
          <AdminInput
            type="number"
            min={1}
            max={365}
            aria-label="Repeat every (days)"
            value={draft.cadence_days ?? 0}
            onChange={(e) => set("cadence_days", Number(e.target.value))}
          />
        </AdminField>
      )}

      <AdminField label="Title" error={errors.title_template} required>
        <AdminInput
          value={draft.title_template}
          onChange={(e) => set("title_template", e.target.value)}
        />
      </AdminField>
      <AdminField label="Message" error={errors.body_template}>
        <AdminTextarea
          rows={3}
          value={draft.body_template}
          onChange={(e) => set("body_template", e.target.value)}
        />
      </AdminField>
      <p className="text-xs text-muted-foreground">
        Placeholders:{" "}
        {PLACEHOLDERS[draft.kind].map((p, i) => (
          <span key={p.key}>
            {i > 0 && ", "}
            <code>{`{${p.key}}`}</code> {p.description.toLowerCase()}
          </span>
        ))}
      </p>

      <NoticePreview
        title={renderTemplate(draft.title_template, vars)}
        body={renderTemplate(draft.body_template, vars)}
        href={draft.href || null}
        banner={draft.show_banner}
        bell={draft.show_in_bell}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField
          label="Link (optional)"
          hint="A page on this site, e.g. /material-prices"
          error={errors.href}
        >
          <AdminInput
            value={draft.href ?? ""}
            onChange={(e) => set("href", e.target.value)}
          />
        </AdminField>
        <AdminField label="Who sees it">
          <AdminSelect
            value={draft.audience}
            onChange={(e) => set("audience", e.target.value as NoticeAudience)}
          >
            {Object.entries(AUDIENCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
      </div>

      <ChannelToggles
        banner={draft.show_banner}
        bell={draft.show_in_bell}
        onBanner={(v) => set("show_banner", v)}
        onBell={(v) => set("show_in_bell", v)}
        error={errors.channels}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <AdminField label="Show each notice for (hours)" error={errors.lifetime_hours}>
          <AdminInput
            type="number"
            min={1}
            max={720}
            aria-label="Show each notice for (hours)"
            value={draft.lifetime_hours}
            onChange={(e) => set("lifetime_hours", Number(e.target.value))}
          />
        </AdminField>
        <AdminField label="Starts" error={errors.starts_at}>
          <AdminInput
            type="datetime-local"
            value={toLocalInput(draft.starts_at)}
            onChange={(e) =>
              set("starts_at", fromLocalInput(e.target.value) ?? "")
            }
          />
        </AdminField>
        <AdminField label="Ends (optional)" error={errors.ends_at}>
          <AdminInput
            type="datetime-local"
            value={toLocalInput(draft.ends_at)}
            onChange={(e) => set("ends_at", fromLocalInput(e.target.value))}
          />
        </AdminField>
      </div>

      {saveError && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {saveError}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <AdminButton variant="secondary" onClick={onCancel}>
          Cancel
        </AdminButton>
        <AdminButton onClick={save} loading={saving}>
          Save rule
        </AdminButton>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- page

const EMPTY_COMPOSE: ComposeDraft = {
  category: "announcement",
  title: "",
  body: "",
  href: "",
  audience: "everyone",
  show_banner: true,
  show_in_bell: true,
  publish_at: null,
  duration_hours: 24,
};

const STATUS_LABELS: Record<NoticeStatus, string> = {
  live: "Live",
  scheduled: "Scheduled",
  ended: "Ended",
  expired: "Expired",
};

export default function AdminSiteNotifications() {
  const auth = useAuthSafe();
  const userId = auth?.user?.id ?? null;
  const { success, error: showError } = useToast();
  const [tab, setTab] = useState<Tab>("automations");
  const [rules, setRules] = useState<SiteNotificationRule[]>([]);
  const [notices, setNotices] = useState<SiteNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<RuleDraft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SiteNotificationRule | null>(null);
  const [compose, setCompose] = useState<ComposeDraft>(EMPTY_COMPOSE);
  const [composeErrors, setComposeErrors] = useState<Record<string, string>>({});
  const [publishing, setPublishing] = useState(false);
  const [filter, setFilter] = useState<"all" | NoticeStatus>("all");

  const load = useCallback(async () => {
    setLoading(true);
    const [r, n] = await Promise.all([listRules(), listNotices()]);
    setRules(r.data);
    setNotices(n.data);
    setLoadError(r.error || n.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const refreshNotices = async () => {
    const n = await listNotices();
    if (!n.error) setNotices(n.data);
    announceSiteNoticesChanged();
  };

  const toggleRule = async (rule: SiteNotificationRule, enabled: boolean) => {
    setRules((all) => all.map((r) => (r.id === rule.id ? { ...r, enabled } : r)));
    const { error } = await setRuleEnabled(rule.id, enabled);
    if (error) {
      setRules((all) =>
        all.map((r) => (r.id === rule.id ? { ...r, enabled: !enabled } : r)),
      );
      showError("Could not change the rule", error);
    } else {
      success(enabled ? `“${rule.name}” is on` : `“${rule.name}” is off`);
    }
  };

  const sendTest = async (rule: SiteNotificationRule) => {
    const { error } = await insertNotice(testNoticeRow(rule, new Date(), userId));
    if (error) return showError("Test not sent", error);
    success("Test sent", "Only admins see it, for 30 minutes.");
    await refreshNotices();
  };

  const publishNow = async (rule: SiteNotificationRule) => {
    const { data, error } = await publishReminderNow(rule.id);
    if (error) return showError("Not published", error);
    success(data > 0 ? "Reminder published" : "Nothing published");
    await load();
    announceSiteNoticesChanged();
  };

  const removeRule = async (rule: SiteNotificationRule) => {
    const { error } = await deleteRule(rule.id);
    setConfirmDelete(null);
    if (error) return showError("Rule not deleted", error);
    setRules((all) => all.filter((r) => r.id !== rule.id));
    success("Rule deleted", "Notices it already published stay until they end.");
  };

  const publishCompose = async () => {
    const now = new Date();
    const found = validateCompose(compose, now);
    setComposeErrors(found as Record<string, string>);
    if (Object.keys(found).length) return;
    setPublishing(true);
    const { error } = await insertNotice(composeToRow(compose, now, userId));
    setPublishing(false);
    if (error) return showError("Notice not published", error);
    success(compose.publish_at ? "Notice scheduled" : "Notice published");
    setCompose(EMPTY_COMPOSE);
    setComposeErrors({});
    await refreshNotices();
    setTab("published");
  };

  const finish = async (notice: SiteNotice) => {
    const { error } = await endNotice(notice.id);
    if (error) return showError("Notice not ended", error);
    success("Notice ended");
    await refreshNotices();
  };

  const remove = async (notice: SiteNotice) => {
    const { error } = await deleteNotice(notice.id);
    if (error) return showError("Notice not deleted", error);
    success("Notice deleted");
    await refreshNotices();
  };

  const now = new Date();
  const shown = useMemo(
    () =>
      notices.filter(
        (n) => filter === "all" || noticeStatus(n, new Date()) === filter,
      ),
    [notices, filter],
  );

  return (
    <div>
      <AdminHeader
        title="Site Notifications"
        subtitle="Notices the site sends by itself for price changes, new features and reminders, and ones you write yourself. They appear in the banner, the bell or both."
        action={
          <AdminButton variant="secondary" icon={RefreshCw} onClick={() => void load()}>
            Refresh
          </AdminButton>
        }
      />

      <div className="mb-6 flex gap-1 border-b border-border/60" role="tablist">
        {(
          [
            ["automations", "Automations"],
            ["compose", "Write a notice"],
            ["published", "Published"],
          ] as Array<[Tab, string]>
        ).map(([key, label]) => (
          <AdminTabButton key={key} active={tab === key} onClick={() => setTab(key)}>
            {label}
          </AdminTabButton>
        ))}
      </div>

      {loading ? (
        <StateMessage type="loading" title="Loading" message="Reading rules and notices." />
      ) : loadError ? (
        <StateMessage
          type="error"
          title="Could not load site notifications"
          message={loadError}
          action={<AdminButton onClick={() => void load()}>Try again</AdminButton>}
        />
      ) : tab === "automations" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(KIND_LABELS) as RuleKind[]).map((kind) => (
              <AdminButton
                key={kind}
                variant="secondary"
                icon={Plus}
                onClick={() => setEditing(presetRule(kind))}
              >
                {`Add ${KIND_LABELS[kind].toLowerCase()} rule`}
              </AdminButton>
            ))}
          </div>
          {rules.length === 0 ? (
            <StateMessage
              type="empty"
              title="No automations yet"
              message="Add a rule above. New rules start switched off, so nothing is sent until you turn one on."
            />
          ) : (
            <ul className="space-y-3" aria-label="Automation rules">
              {rules.map((rule) => {
                const Icon = KIND_ICONS[rule.kind];
                const next = nextReminderAt(rule, now);
                return (
                  <li key={rule.id}>
                    <AdminCard>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-semibold text-foreground">
                            <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                            {rule.name}
                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                              {KIND_LABELS[rule.kind]}
                            </span>
                          </p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {describeRule(rule)}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Sent {rule.fire_count} {rule.fire_count === 1 ? "time" : "times"} · last {formatWhen(rule.last_fired_at)}
                            {rule.kind === "reminder" &&
                              (next ? ` · next ${formatWhen(next.toISOString())}` : " · not scheduled")}
                          </p>
                        </div>
                        <Toggle
                          checked={rule.enabled}
                          onChange={(v) => void toggleRule(rule, v)}
                          srLabel={`${rule.name} switched on`}
                        />
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <AdminButton
                          variant="secondary"
                          icon={Pencil}
                          aria-label={`Edit ${rule.name}`}
                          onClick={() => setEditing(toDraft(rule))}
                        >
                          Edit
                        </AdminButton>
                        <AdminButton
                          variant="secondary"
                          icon={FlaskConical}
                          aria-label={`Send a test of ${rule.name}`}
                          onClick={() => void sendTest(rule)}
                        >
                          Send test
                        </AdminButton>
                        {rule.kind === "reminder" && (
                          <AdminButton
                            variant="secondary"
                            icon={Send}
                            aria-label={`Publish ${rule.name} now`}
                            onClick={() => void publishNow(rule)}
                          >
                            Publish now
                          </AdminButton>
                        )}
                        <AdminButton
                          variant="danger"
                          icon={Trash2}
                          aria-label={`Delete ${rule.name}`}
                          onClick={() => setConfirmDelete(rule)}
                        >
                          Delete
                        </AdminButton>
                      </div>
                    </AdminCard>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : tab === "compose" ? (
        <AdminCard>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Category">
                <AdminSelect
                  value={compose.category}
                  onChange={(e) =>
                    setCompose((c) => ({ ...c, category: e.target.value as NoticeCategory }))
                  }
                >
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField label="Who sees it">
                <AdminSelect
                  value={compose.audience}
                  onChange={(e) =>
                    setCompose((c) => ({ ...c, audience: e.target.value as NoticeAudience }))
                  }
                >
                  {Object.entries(AUDIENCE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
            </div>
            <AdminField label="Title" error={composeErrors.title} required>
              <AdminInput
                value={compose.title}
                onChange={(e) => setCompose((c) => ({ ...c, title: e.target.value }))}
              />
            </AdminField>
            <AdminField label="Message" error={composeErrors.body}>
              <AdminTextarea
                rows={3}
                value={compose.body}
                onChange={(e) => setCompose((c) => ({ ...c, body: e.target.value }))}
              />
            </AdminField>
            <AdminField
              label="Link (optional)"
              hint="A page on this site, e.g. /pricing"
              error={composeErrors.href}
            >
              <AdminInput
                value={compose.href}
                onChange={(e) => setCompose((c) => ({ ...c, href: e.target.value }))}
              />
            </AdminField>
            <ChannelToggles
              banner={compose.show_banner}
              bell={compose.show_in_bell}
              onBanner={(v) => setCompose((c) => ({ ...c, show_banner: v }))}
              onBell={(v) => setCompose((c) => ({ ...c, show_in_bell: v }))}
              error={composeErrors.channels}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField
                label="Publish at (optional)"
                hint="Leave empty to publish now."
                error={composeErrors.publish_at}
              >
                <AdminInput
                  type="datetime-local"
                  value={toLocalInput(compose.publish_at)}
                  onChange={(e) =>
                    setCompose((c) => ({ ...c, publish_at: fromLocalInput(e.target.value) }))
                  }
                />
              </AdminField>
              <AdminField label="Show for (hours)" error={composeErrors.duration_hours}>
                <AdminInput
                  type="number"
                  min={1}
                  max={720}
                  aria-label="Show for (hours)"
                  value={compose.duration_hours}
                  onChange={(e) =>
                    setCompose((c) => ({ ...c, duration_hours: Number(e.target.value) }))
                  }
                />
              </AdminField>
            </div>
            <NoticePreview
              title={compose.title.trim()}
              body={compose.body.trim()}
              href={compose.href.trim() || null}
              banner={compose.show_banner}
              bell={compose.show_in_bell}
            />
            <div className="flex justify-end">
              <AdminButton icon={Megaphone} onClick={() => void publishCompose()} loading={publishing}>
                {compose.publish_at ? "Schedule notice" : "Publish notice"}
              </AdminButton>
            </div>
          </div>
        </AdminCard>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2" aria-label="Filter notices">
            {(["all", "live", "scheduled", "ended", "expired"] as const).map((key) => (
              <AdminTabButton
                key={key}
                variant="filter"
                active={filter === key}
                onClick={() => setFilter(key)}
              >
                {key === "all" ? "All" : STATUS_LABELS[key]}
              </AdminTabButton>
            ))}
          </div>
          {shown.length === 0 ? (
            <StateMessage
              type="empty"
              title="No notices here"
              message="Published, scheduled and ended notices are listed here."
            />
          ) : (
            <ul className="space-y-3" aria-label="Published notices">
              {shown.map((notice) => {
                const status = noticeStatus(notice, now);
                return (
                  <li key={notice.id}>
                    <AdminCard compact>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">
                            <BellRing className="mr-1.5 inline h-4 w-4 text-primary" aria-hidden="true" />
                            {notice.title}
                          </p>
                          {notice.body && (
                            <p className="text-sm text-muted-foreground">{notice.body}</p>
                          )}
                          <p className="mt-1 text-xs text-muted-foreground">
                            {STATUS_LABELS[status]} · {SOURCE_LABELS[notice.source ?? "manual"] ?? "Manual"} ·{" "}
                            {AUDIENCE_LABELS[notice.audience ?? "everyone"]} · {formatWhen(notice.published_at)} to{" "}
                            {formatWhen(notice.expires_at)}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          {(status === "live" || status === "scheduled") && (
                            <AdminButton
                              variant="secondary"
                              aria-label={`End ${notice.title}`}
                              onClick={() => void finish(notice)}
                            >
                              End
                            </AdminButton>
                          )}
                          <AdminButton
                            variant="danger"
                            aria-label={`Delete notice ${notice.title}`}
                            onClick={() => void remove(notice)}
                          >
                            Delete
                          </AdminButton>
                        </div>
                      </div>
                    </AdminCard>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {editing && (
        <AdminModal
          title={editing.id ? `Edit “${editing.name}”` : `New ${KIND_LABELS[editing.kind].toLowerCase()} rule`}
          description="Set when the notice is sent, what it says and who sees it."
          onClose={() => setEditing(null)}
        >
          <RuleEditor
            initial={editing}
            onCancel={() => setEditing(null)}
            onSaved={(rule) => {
              setRules((all) => {
                const exists = all.some((r) => r.id === rule.id);
                return exists ? all.map((r) => (r.id === rule.id ? rule : r)) : [...all, rule];
              });
              setEditing(null);
              success("Rule saved", rule.enabled ? "It is on." : "It is off until you turn it on.");
            }}
          />
        </AdminModal>
      )}

      {confirmDelete && (
        <AdminModal
          title={`Delete “${confirmDelete.name}”?`}
          description="Deleting stops the rule. Notices it already published stay until they end."
          onClose={() => setConfirmDelete(null)}
          maxWidth="max-w-md"
        >
          <p className="text-sm text-muted-foreground">
            The rule stops sending. Notices it already published stay until they end.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setConfirmDelete(null)}>
              Keep it
            </AdminButton>
            <AdminButton variant="danger" onClick={() => void removeRule(confirmDelete)}>
              Delete rule
            </AdminButton>
          </div>
        </AdminModal>
      )}
    </div>
  );
}
