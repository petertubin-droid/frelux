/**
 * FRELUX Admin, International Markets Management
 *
 * Manage market profiles, material rules, products, pricing, and
 * calculator availability per market.
 *
 * This is purely additive, does not modify any existing admin pages.
 */

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Loader2,
  Plus,
  Trash2,
  Edit2,
  Globe,
  Calculator as CalcIcon,
  FileText,
  Save,
  Layers,
  ShieldCheck,
  AlertTriangle,
  Package,
} from "lucide-react";
import { getConstructionTypology } from "@/lib/estimation/construction-typologies";
import { resolveWallMethodology } from "@/lib/engineering/wall-methodology";
import { resolveTypologyProfile } from "@/lib/engineering/typology-profile";
import { getElectricalProfile } from "@/lib/estimation/electrical-profiles";
import { getPlumbingProfile } from "@/lib/estimation/plumbing-profiles";
import {
  fetchMarketProfiles,
  upsertMarketProfile,
  deleteMarketProfile,
  fetchMaterialRulesDb,
  upsertMaterialRule,
  deleteMaterialRule,
  fetchCalculatorConfigsDb,
  toggleCalculatorAvailability,
} from "@/lib/international";
import type {
  MarketProfile,
  MarketMaterialRule,
  MarketCalculatorConfig,
  MarketCalculatorType,
  MarketStatus,
  MeasurementSystem,
} from "@/types/international";
import {
  MARKET_STATUS_LABELS,
  MEASUREMENT_SYSTEM_LABELS,
  CALCULATOR_TYPE_LABELS,
} from "@/types/international";
import { classNames } from "@/lib/utils";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { AdminCard, StateMessage } from "@/components/admin/AdminUi";
import { supabase } from "@/lib/supabase";
import { useEscapeKey } from "@/lib/use-escape-key";
import { ALL_43_MARKET_PROFILES } from "@/lib/international/market-context";
import {
  consistencySummary,
  marketConsistencyRows,
} from "@/lib/international/market-consistency";
import {
  roleCoverageByMarket,
  roleCoverageSummary,
} from "@/lib/international/price-role-coverage";

type Tab =
  | "readiness"
  | "profiles"
  | "rules"
  | "calculators"
  | "typologies"
  | "consistency"
  | "coverage";

export default function AdminMarkets() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<Tab>("profiles");
  const [selectedMarket, setSelectedMarket] = useState<string>("NG");

  return (
    <div>
      <AdminPageHeader
        eyebrow={t("Markets")}
        title={t("International Markets")}
      />

      {/* Market selector */}
      <div className="mb-6">
        <label className="mb-1 block text-sm font-semibold text-card-foreground dark:text-muted-foreground/60">
          {t("Selected Market")}
        </label>
        <MarketSelector value={selectedMarket} onChange={setSelectedMarket} />
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 border-b border-border dark:border-white/10">
        {(
          [
            ["readiness", "Readiness", ShieldCheck],
            ["profiles", "Market Profiles", Globe],
            ["rules", "Material Rules", FileText],
            ["calculators", "Calculator Availability", CalcIcon],
            ["typologies", "Engineering Typologies", Layers],
            ["consistency", "Data Consistency", ShieldCheck],
            ["coverage", "Price Roles", Package],
          ] as const
        ).map(([key, label, Icon]) => (
          <Button
            variant="ghost"
            key={key}
            onClick={() => setTab(key)}
            className={classNames(
              "flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors",
              tab === key
                ? "border-b-2 border-brand-purple text-brand-purple dark:text-brand-purple-lighter"
                : "text-muted-foreground hover:text-card-foreground dark:text-muted-foreground",
            )}
          >
            <Icon className="h-4 w-4" /> {label}
          </Button>
        ))}
      </div>

      {tab === "readiness" && <ReadinessTab />}
      {tab === "profiles" && <ProfilesTab />}
      {tab === "rules" && selectedMarket && (
        <RulesTab marketCode={selectedMarket} />
      )}
      {tab === "calculators" && selectedMarket && (
        <CalculatorsTab marketCode={selectedMarket} />
      )}
      {tab === "typologies" && selectedMarket && (
        <TypologiesTab marketCode={selectedMarket} />
      )}
      {tab === "consistency" && <ConsistencyTab />}
      {tab === "coverage" && <PriceRoleCoverageTab />}
    </div>
  );
}

// ============================================================
// MARKET SELECTOR
// ============================================================
function MarketSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [markets, setMarkets] = useState<MarketProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchMarketProfiles(true)
      .then(setMarkets)
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);

  if (loading)
    return (
      <Loader2
        aria-hidden="true"
        className="h-4 w-4 animate-spin text-brand-purple"
      />
    );

  if (failed)
    return (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        Could not load the market list. Showing {value}; reload the page to
        pick another market.
      </p>
    );

  return (
    <select
      aria-label="Selected market"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-lg border border-border bg-card px-4 py-2 text-sm text-foreground dark:border-white/10 dark:bg-background dark:text-primary-foreground"
    >
      {markets.map((m) => (
        <option key={m.country_code} value={m.country_code}>
          {m.country_name} ({m.country_code}), {MARKET_STATUS_LABELS[m.status]}
        </option>
      ))}
    </select>
  );
}

// ============================================================
// READINESS TAB
//
// "Active" is a configuration claim; this is the evidence behind it.
// ============================================================
interface MarketReadinessRow {
  market_code: string;
  country_name: string;
  currency: string;
  status: string;
  ui_locale: string;
  translation_pending: boolean;
  priced_rows: number;
  rate_age_days: number | null;
  local_currency_chargeable: boolean;
  tax_rules: number;
  material_rows: number;
  estimation_rows: number;
  pricebook_depth: "local" | "thin" | "none";
  readiness: "ready" | "limited" | "blocked";
  reasons: string[];
}

function ReadinessTab() {
  const [rows, setRows] = useState<MarketReadinessRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data, error: rpcError } = await supabase.rpc(
        "admin_market_readiness",
      );
      if (!alive) return;
      if (rpcError) setError(rpcError.message);
      else setRows((data ?? []) as MarketReadinessRow[]);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (loading) {
    return (
      <StateMessage
        type="loading"
        title="Reading markets"
        message="Reading market readiness…"
      />
    );
  }
  if (error)
    return (
      <StateMessage
        type="error"
        title="Could not read markets"
        message={error}
      />
    );

  const tally = rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.readiness] = (acc[r.readiness] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <AdminCard>
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <span className="rounded-lg bg-emerald-50 px-3 py-1.5 font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
          {tally.ready ?? 0} ready
        </span>
        <span className="rounded-lg bg-amber-50 px-3 py-1.5 font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
          {tally.limited ?? 0} limited
        </span>
        <span className="rounded-lg bg-red-50 px-3 py-1.5 font-medium text-red-700 dark:bg-red-500/10 dark:text-red-400">
          {tally.blocked ?? 0} blocked
        </span>
        <span className="text-xs text-muted-foreground">
          A market is limited when it serves people but something is missing:
          tax rules, a collectable currency, or a price book.
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b border-border/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-3 py-2 font-medium">Market</th>
              <th className="px-3 py-2 font-medium">Readiness</th>
              <th className="px-3 py-2 font-medium">Prices</th>
              <th className="px-3 py-2 font-medium">Rate age</th>
              <th className="px-3 py-2 font-medium">Collected in</th>
              <th className="px-3 py-2 font-medium">Tax rules</th>
              <th className="px-3 py-2 font-medium">Price books</th>
              <th className="px-3 py-2 font-medium">Interface</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.market_code} className="border-t border-border/40">
                <td className="px-3 py-2">
                  <div className="font-medium text-foreground">
                    {r.market_code} · {r.country_name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {r.status} · {r.currency}
                  </div>
                </td>
                <td className="px-3 py-2">
                  <span
                    className={classNames(
                      "rounded px-2 py-0.5 text-xs font-medium capitalize",
                      r.readiness === "ready"
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                        : r.readiness === "limited"
                          ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"
                          : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400",
                    )}
                  >
                    {r.readiness}
                  </span>
                  {r.reasons.length > 0 && (
                    <div className="mt-1 text-xs text-muted-foreground">
                      {r.reasons.join(" · ")}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2 tabular-nums">{r.priced_rows}</td>
                <td className="px-3 py-2 tabular-nums">
                  {r.currency === "USD"
                    ? "base"
                    : r.rate_age_days === null
                      ? "none"
                      : `${r.rate_age_days}d`}
                </td>
                <td className="px-3 py-2">
                  {r.local_currency_chargeable ? r.currency : "USD"}
                </td>
                <td className="px-3 py-2 tabular-nums">{r.tax_rules}</td>
                <td className="px-3 py-2 tabular-nums">
                  {r.material_rows} / {r.estimation_rows}
                </td>
                <td className="px-3 py-2">
                  {r.ui_locale}
                  {r.translation_pending && (
                    <span className="ml-1.5 rounded bg-muted px-1 py-0.5 text-xs uppercase tracking-wide text-muted-foreground">
                      en only
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminCard>
  );
}

// ============================================================
// PROFILES TAB
// ============================================================
function ProfilesTab() {
  const { t } = useLanguage();
  const [profiles, setProfiles] = useState<MarketProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<MarketProfile | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(async (): Promise<MarketProfile[] | null> => {
    setLoading(true);
    setLoadError("");
    try {
      const rows = await fetchMarketProfiles(true);
      setProfiles(rows);
      return rows;
    } catch (e) {
      // A failed read must not look like "0 market profiles".
      setLoadError(errorText(e, "Could not load market profiles."));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleDelete(p: MarketProfile) {
    if (
      !confirm(
        `Delete ${p.country_name}? This will cascade-delete all related rules, products, and pricing.`,
      )
    )
      return;
    setDeleting(p.country_code);
    setActionError("");
    try {
      await deleteMarketProfile(p.country_code);
      const rows = await load();
      // Row-level security turns a refused delete into "0 rows, no error".
      if (rows && rows.some((r) => r.country_code === p.country_code)) {
        setActionError(
          `${p.country_name} was not deleted. Your account may not have permission to delete markets.`,
        );
      }
    } catch (e) {
      setActionError(
        `Could not delete ${p.country_name}: ${errorText(e, "unknown error")}`,
      );
    } finally {
      setDeleting(null);
    }
  }

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  if (loadError) {
    return <LoadErrorBox message={loadError} onRetry={() => void load()} />;
  }

  return (
    <div>
      {actionError && <ErrorBanner message={actionError} />}
      <div className="mb-4 flex justify-between">
        <p className="text-sm text-muted-foreground">
          {profiles.length} market profiles
        </p>
        <Button
          variant="ghost"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus aria-hidden="true" className="h-4 w-4" /> {t("Add Market")}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {profiles.map((p) => (
          <div key={p.id} className="card p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
                  {p.country_name}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {p.country_code} · {p.region}
                </p>
              </div>
              <span
                className={classNames(
                  "rounded-md px-2 py-0.5 text-xs font-semibold",
                  p.status === "active"
                    ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                    : p.status === "coming_soon"
                      ? "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"
                      : "bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground",
                )}
              >
                {MARKET_STATUS_LABELS[p.status]}
              </span>
            </div>

            <div className="mt-2 space-y-1 text-xs text-muted-foreground dark:text-muted-foreground">
              <p>
                Currency: {p.currency_code} ({p.currency_symbol})
              </p>
              <p>
                Measurement:{" "}
                {MEASUREMENT_SYSTEM_LABELS[p.default_measurement_system]}
              </p>
              <p>Version: {p.profile_version}</p>
              {p.inherits_from && <p>Inherits from: {p.inherits_from}</p>}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-2 dark:border-white/5">
              <Button
                variant="ghost"
                onClick={() => setEditing(p)}
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-brand-purple"
              >
                <Edit2 className="h-3 w-3" /> {t("Edit")}
              </Button>
              {p.country_code !== "NG" && (
                <Button
                  variant="ghost"
                  aria-label={`Delete ${p.country_name}`}
                  disabled={deleting === p.country_code}
                  onClick={() => void handleDelete(p)}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-red-500"
                >
                  <Trash2 aria-hidden="true" className="h-3 w-3" />{" "}
                  {t("Delete")}
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {(editing || showNew) && (
        <ProfileEditModal
          profile={editing}
          onClose={() => {
            setEditing(null);
            setShowNew(false);
          }}
          onSaved={() => {
            setEditing(null);
            setShowNew(false);
            setActionError("");
            void load();
          }}
        />
      )}
    </div>
  );
}

function ProfileEditModal({
  profile,
  onClose,
  onSaved,
}: {
  profile: MarketProfile | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  useEscapeKey(onClose);
  const { t } = useLanguage();
  const [form, setForm] = useState({
    country_code: profile?.country_code ?? "",
    country_name: profile?.country_name ?? "",
    // A market FRELUX knows nothing about starts blank. Filling a new
    // profile with naira and "West Africa" is exactly the region-locked
    // default the globalization standard forbids; a known country is filled
    // from the built-in catalog instead (see the country_code handler).
    region: profile?.region ?? "",
    currency_code: profile?.currency_code ?? "",
    currency_symbol: profile?.currency_symbol ?? "",
    currency_name: profile?.currency_name ?? "",
    default_measurement_system: profile?.default_measurement_system ?? "metric",
    default_length_unit: profile?.default_length_unit ?? "meters",
    default_area_unit: profile?.default_area_unit ?? "sqm",
    default_language: profile?.default_language ?? "en",
    status: profile?.status ?? "unsupported",
    profile_version: profile?.profile_version ?? "1.0.0",
    sort_order: String(profile?.sort_order ?? 100),
    is_visible: profile?.is_visible ?? false,
    inherits_from: profile?.inherits_from ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSave() {
    const problem = validateProfileForm(form);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await upsertMarketProfile({
        ...form,
        country_name: form.country_name.trim(),
        region: form.region.trim(),
        currency_symbol: form.currency_symbol.trim(),
        currency_name: form.currency_name.trim(),
        inherits_from: form.inherits_from.trim().toUpperCase() || null,
        supported_length_units:
          form.default_measurement_system === "imperial"
            ? ["feet"]
            : form.default_measurement_system === "mixed"
              ? ["meters", "feet", "inches"]
              : ["meters", "feet"],
        supported_area_units: ["sqm", "sqft"],
        is_visible: form.is_visible,
        sort_order: Number(form.sort_order),
      } as unknown as Partial<MarketProfile> & { country_code: string });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-card p-6 dark:bg-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <h2 className="mb-4 text-lg font-bold text-foreground dark:text-primary-foreground">
          {profile ? `Edit ${profile.country_name}` : "New Market Profile"}
        </h2>

        {error && <ErrorBanner message={error} />}

        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Country Code (ISO)"
            value={form.country_code}
            onChange={(v) => {
              const code = v.toUpperCase();
              // A known country is filled from the catalog so the admin never
              // has to remember its currency; an unknown one stays blank.
              const known = ALL_43_MARKET_PROFILES.find(
                (p) => p.country_code === code,
              );
              setForm({
                ...form,
                country_code: code,
                ...(known && !profile
                  ? {
                      country_name: form.country_name || known.country_name,
                      region: known.region ?? "",
                      currency_code: known.currency_code,
                      currency_symbol: known.currency_symbol,
                      currency_name: known.currency_name ?? "",
                      default_measurement_system:
                        known.default_measurement_system,
                    }
                  : {}),
              });
            }}
            disabled={!!profile}
            placeholder={t("ISO code, e.g. KE")}
          />
          <Field
            label="Country Name"
            value={form.country_name}
            onChange={(v) => setForm({ ...form, country_name: v })}
            placeholder={t("Nigeria")}
          />
          <Field
            label="Region"
            value={form.region}
            onChange={(v) => setForm({ ...form, region: v })}
            placeholder={t("West Africa")}
          />
          <Field
            label="Currency Code"
            value={form.currency_code}
            onChange={(v) =>
              setForm({ ...form, currency_code: v.toUpperCase() })
            }
            placeholder={t("NGN")}
          />
          <Field
            label="Currency Symbol"
            value={form.currency_symbol}
            onChange={(v) => setForm({ ...form, currency_symbol: v })}
            placeholder="₦"
          />
          <Field
            label="Currency Name"
            value={form.currency_name}
            onChange={(v) => setForm({ ...form, currency_name: v })}
            placeholder={t("Naira")}
          />
          <SelectField
            label="Measurement System"
            value={form.default_measurement_system}
            onChange={(v) =>
              setForm({
                ...form,
                default_measurement_system: v as MeasurementSystem,
              })
            }
            options={Object.entries(MEASUREMENT_SYSTEM_LABELS).map(
              ([v, l]) => ({ value: v, label: l }),
            )}
          />
          <SelectField
            label="Status"
            value={form.status}
            onChange={(v) => setForm({ ...form, status: v as MarketStatus })}
            options={Object.entries(MARKET_STATUS_LABELS).map(([v, l]) => ({
              value: v,
              label: l,
            }))}
          />
          <Field
            label="Default Length Unit"
            value={form.default_length_unit}
            onChange={(v) => setForm({ ...form, default_length_unit: v })}
            placeholder="meters"
          />
          <Field
            label="Default Area Unit"
            value={form.default_area_unit}
            onChange={(v) => setForm({ ...form, default_area_unit: v })}
            placeholder="sqm"
          />
          <Field
            label="Profile Version"
            value={form.profile_version}
            onChange={(v) => setForm({ ...form, profile_version: v })}
            placeholder="1.0.0"
          />
          <Field
            label="Sort Order"
            value={String(form.sort_order)}
            onChange={(v) => setForm({ ...form, sort_order: v })}
            placeholder="100"
          />
          <Field
            label="Inherits From (country code)"
            value={form.inherits_from}
            onChange={(v) =>
              setForm({ ...form, inherits_from: v.toUpperCase() })
            }
            placeholder=""
          />
          <label className="flex items-center gap-2 text-sm text-card-foreground dark:text-muted-foreground/60">
            <input
              type="checkbox"
              checked={form.is_visible}
              onChange={(e) =>
                setForm({ ...form, is_visible: e.target.checked })
              }
              className="h-4 w-4 rounded border-border text-brand-purple"
            />
            {t("Visible in country selector")}
          </label>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-muted-foreground dark:border-white/10 dark:text-muted-foreground"
          >
            {t("Cancel")}
          </Button>
          <Button
            variant="default"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Save aria-hidden="true" className="h-4 w-4" />
            )}{" "}
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// RULES TAB
// ============================================================
function RulesTab({ marketCode }: { marketCode: string }) {
  const { t } = useLanguage();
  const [rules, setRules] = useState<MarketMaterialRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  // Only the latest request may write state: a slow read for the market the
  // admin just left must not replace the one they are looking at.
  const requestRef = useRef(0);

  const load = useCallback(async (): Promise<MarketMaterialRule[] | null> => {
    const request = ++requestRef.current;
    setLoading(true);
    setLoadError("");
    try {
      const rows = await fetchMaterialRulesDb(marketCode);
      if (request !== requestRef.current) return null;
      setRules(rows);
      return rows;
    } catch (e) {
      if (request !== requestRef.current) return null;
      setRules([]);
      setLoadError(errorText(e, `Could not load material rules for ${marketCode}.`));
      return null;
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [marketCode]);

  useEffect(() => {
    setActionError("");
    void load();
  }, [load]);

  async function handleDelete(r: MarketMaterialRule) {
    if (!confirm(`Delete rule "${r.rule_key}" for ${marketCode}?`)) return;
    setDeleting(r.id);
    setActionError("");
    try {
      await deleteMaterialRule(r.id);
      const rows = await load();
      if (rows && rows.some((x) => x.id === r.id)) {
        setActionError(
          `Rule "${r.rule_key}" was not deleted. Your account may not have permission to delete rules.`,
        );
      }
    } catch (e) {
      setActionError(
        `Could not delete rule "${r.rule_key}": ${errorText(e, "unknown error")}`,
      );
    } finally {
      setDeleting(null);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  if (loadError) {
    return <LoadErrorBox message={loadError} onRetry={() => void load()} />;
  }

  return (
    <div>
      {actionError && <ErrorBanner message={actionError} />}
      <div className="mb-4 flex justify-between">
        <p className="text-sm text-muted-foreground">
          {rules.length} material rules for {marketCode}
        </p>
        <Button
          variant="ghost"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus aria-hidden="true" className="h-4 w-4" /> {t("Add Rule")}
        </Button>
      </div>

      {rules.length === 0 ? (
        <p className="text-sm text-muted-foreground py-10 text-center">
          No material rules configured for this market yet.
          {marketCode === "NG" &&
            " (Nigeria uses existing calculator defaults, rules can override them)"}
        </p>
      ) : (
        <div className="space-y-2">
          {rules.map((r) => (
            <div
              key={r.id}
              className="card flex items-center justify-between p-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-brand-purple">
                    {CALCULATOR_TYPE_LABELS[
                      r.calculator_type as MarketCalculatorType
                    ] ?? r.calculator_type}
                  </span>
                  <span className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                    {r.rule_key}
                  </span>
                  {r.rule_label && (
                    <span className="text-xs text-muted-foreground">
                      ({r.rule_label})
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Version {r.rule_version} ·{" "}
                  {r.is_active ? "Active" : "Inactive"}
                </p>
                <pre className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground overflow-x-auto">
                  {JSON.stringify(r.rule_value, null, 2)}
                </pre>
              </div>
              <Button
                aria-label={`Delete material rule ${r.rule_key}`}
                variant="ghost"
                disabled={deleting === r.id}
                onClick={() => void handleDelete(r)}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10"
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {showNew && (
        <RuleEditModal
          marketCode={marketCode}
          onClose={() => setShowNew(false)}
          onSaved={() => {
            setShowNew(false);
            setActionError("");
            void load();
          }}
        />
      )}
    </div>
  );
}

function RuleEditModal({
  marketCode,
  onClose,
  onSaved,
}: {
  marketCode: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  useEscapeKey(onClose);
  const { t } = useLanguage();
  const [form, setForm] = useState({
    calculator_type: "painting" as MarketCalculatorType,
    rule_key: "",
    rule_label: "",
    rule_value: "{}",
    rule_version: "1.0.0",
    description: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSave() {
    const ruleKey = form.rule_key.trim();
    if (!ruleKey) {
      setError("Rule key is required.");
      return;
    }
    if (!/^[a-z][a-z0-9_]*$/.test(ruleKey)) {
      setError(
        "Rule key must be lower-case letters, digits and underscores, starting with a letter (e.g. paint_coverage_per_coat).",
      );
      return;
    }
    let parsedValue: unknown;
    try {
      parsedValue = JSON.parse(form.rule_value);
    } catch {
      setError("Rule value must be valid JSON");
      return;
    }
    if (
      parsedValue === null ||
      typeof parsedValue !== "object" ||
      Array.isArray(parsedValue)
    ) {
      setError('Rule value must be a JSON object, e.g. {"coverage": 35}.');
      return;
    }
    if (!form.rule_version.trim()) {
      setError("Rule version is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await upsertMaterialRule({
        market_code: marketCode,
        calculator_type: form.calculator_type,
        rule_key: ruleKey,
        rule_label: form.rule_label.trim() || null,
        rule_value: parsedValue,
        rule_version: form.rule_version.trim(),
        description: form.description.trim() || null,
        is_active: true,
      } as Partial<MarketMaterialRule>);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="max-h-[80vh] w-full max-w-xl overflow-y-auto rounded-xl bg-card p-6 dark:bg-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <h2 className="mb-4 text-lg font-bold text-foreground dark:text-primary-foreground">
          New Material Rule ({marketCode})
        </h2>
        {error && <ErrorBanner message={error} />}
        <div className="space-y-3">
          <SelectField
            label="Calculator"
            value={form.calculator_type}
            onChange={(v) =>
              setForm({ ...form, calculator_type: v as MarketCalculatorType })
            }
            options={Object.entries(CALCULATOR_TYPE_LABELS).map(([v, l]) => ({
              value: v,
              label: l,
            }))}
          />
          <Field
            label="Rule Key"
            value={form.rule_key}
            onChange={(v) => setForm({ ...form, rule_key: v })}
            placeholder="paint_coverage_per_coat"
          />
          <Field
            label="Rule Label"
            value={form.rule_label}
            onChange={(v) => setForm({ ...form, rule_label: v })}
            placeholder={t("Paint Coverage Per Coat")}
          />
          <div>
            <label className="mb-1 block text-sm font-semibold text-card-foreground dark:text-muted-foreground/60">
              {t("Rule Value (JSON)")}
            </label>
            <textarea
              aria-label={t("Rule Value (JSON)")}
              value={form.rule_value}
              onChange={(e) => setForm({ ...form, rule_value: e.target.value })}
              rows={4}
              className="w-full rounded-lg border border-border px-3 py-2 font-mono text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              placeholder='{"coverage": 35, "coverage_unit": "m² per bucket"}'
            />
          </div>
          <Field
            label="Description"
            value={form.description}
            onChange={(v) => setForm({ ...form, description: v })}
            placeholder={t("Coverage per coat for standard paint")}
          />
          <Field
            label="Rule Version"
            value={form.rule_version}
            onChange={(v) => setForm({ ...form, rule_version: v })}
            placeholder="1.0.0"
          />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-muted-foreground dark:border-white/10 dark:text-muted-foreground"
          >
            {t("Cancel")}
          </Button>
          <Button
            variant="default"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : (
              <Save aria-hidden="true" className="h-4 w-4" />
            )}{" "}
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// CALCULATORS TAB
// ============================================================
function CalculatorsTab({ marketCode }: { marketCode: string }) {
  const [configs, setConfigs] = useState<MarketCalculatorConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [pending, setPending] = useState<MarketCalculatorType | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(
    async (opts: { quiet?: boolean } = {}) => {
      const request = ++requestRef.current;
      if (!opts.quiet) setLoading(true);
      setLoadError("");
      try {
        const rows = await fetchCalculatorConfigsDb(marketCode);
        if (request !== requestRef.current) return null;
        setConfigs(rows);
        return rows;
      } catch (e) {
        if (request !== requestRef.current) return null;
        setConfigs([]);
        // A failed read must not show every calculator as switched off.
        setLoadError(
          errorText(e, `Could not load calculator settings for ${marketCode}.`),
        );
        return null;
      } finally {
        if (request === requestRef.current) setLoading(false);
      }
    },
    [marketCode],
  );

  useEffect(() => {
    setActionError("");
    void load();
  }, [load]);

  async function handleToggle(calc: MarketCalculatorType, next: boolean) {
    setPending(calc);
    setActionError("");
    try {
      await toggleCalculatorAvailability(marketCode, calc, next);
      const rows = await load({ quiet: true });
      const saved = rows?.find((c) => c.calculator_type === calc);
      if (rows && (!saved || saved.is_available !== next)) {
        setActionError(
          `${CALCULATOR_TYPE_LABELS[calc]} was not changed. Your account may not have permission to edit calculator settings.`,
        );
      }
    } catch (e) {
      setActionError(
        `Could not ${next ? "enable" : "disable"} ${CALCULATOR_TYPE_LABELS[calc]}: ${errorText(e, "unknown error")}`,
      );
    } finally {
      setPending(null);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  if (loadError) {
    return <LoadErrorBox message={loadError} onRetry={() => void load()} />;
  }

  const allCalculators = Object.keys(
    CALCULATOR_TYPE_LABELS,
  ) as MarketCalculatorType[];

  return (
    <div>
      {actionError && <ErrorBanner message={actionError} />}
      <p className="mb-4 text-sm text-muted-foreground">
        Control which calculators are available in this market.
        {marketCode === "NG" &&
          " Nigeria has all calculators active by default."}
      </p>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {allCalculators.map((calc) => {
          const config = configs.find((c) => c.calculator_type === calc);
          // Nigeria defaults to on, but a saved "off" row is honoured by the
          // capability registry, so the switch must show it (it used to stay
          // on whatever the database said, so switching off looked broken).
          const isAvailable =
            config?.is_available ?? marketCode === "NG";

          return (
            <div
              key={calc}
              className="card flex items-center justify-between p-3"
            >
              <div>
                <p className="text-sm font-semibold text-foreground dark:text-primary-foreground">
                  {CALCULATOR_TYPE_LABELS[calc]}
                </p>
                <p className="text-xs text-muted-foreground">
                  {config ? `v${config.config_version}` : "No config"}
                </p>
              </div>
              <Button
                variant="ghost"
                role="switch"
                aria-checked={isAvailable}
                aria-label={`${CALCULATOR_TYPE_LABELS[calc]} available in ${marketCode}`}
                disabled={pending !== null}
                onClick={() => void handleToggle(calc, !isAvailable)}
                className={classNames(
                  "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                  isAvailable ? "bg-primary" : "bg-muted dark:bg-white/10",
                )}
              >
                <span
                  className={classNames(
                    "inline-block h-4 w-4 transform rounded-full bg-card transition-transform",
                    isAvailable ? "translate-x-6" : "translate-x-1",
                  )}
                />
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// SHARED FORM COMPONENTS
// ============================================================

function errorText(e: unknown, fallback: string): string {
  if (e instanceof Error && e.message) return e.message;
  if (e && typeof e === "object" && "message" in e) {
    const m = (e as { message?: unknown }).message;
    if (typeof m === "string" && m) return m;
  }
  return fallback;
}

function validateProfileForm(form: {
  country_code: string;
  country_name: string;
  currency_code: string;
  currency_symbol: string;
  sort_order: string | number;
  inherits_from: string;
  profile_version: string;
}): string | null {
  const code = form.country_code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code))
    return "Country code must be a 2-letter ISO code, e.g. KE.";
  if (!form.country_name.trim()) return "Country name is required.";
  if (!/^[A-Z]{3}$/.test(form.currency_code.trim().toUpperCase()))
    return "Currency code must be a 3-letter ISO code, e.g. KES.";
  if (!form.currency_symbol.trim()) return "Currency symbol is required.";
  const sort = String(form.sort_order).trim();
  if (!/^-?\d+$/.test(sort))
    return "Sort order must be a whole number.";
  const parent = form.inherits_from.trim().toUpperCase();
  if (parent && !/^[A-Z]{2}$/.test(parent))
    return "Inherits from must be a 2-letter country code or blank.";
  if (parent && parent === code) return "A market cannot inherit from itself.";
  if (!form.profile_version.trim()) return "Profile version is required.";
  return null;
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400"
    >
      {message}
    </div>
  );
}

function LoadErrorBox({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400"
    >
      <p>{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
function Field({
  label,
  value,
  onChange,
  disabled,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-card-foreground dark:text-muted-foreground/60">
        {label}
      </label>
      <input
        aria-label={label}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className="w-full rounded-lg border border-border px-3 py-1.5 text-sm text-foreground dark:border-white/10 dark:bg-background dark:text-primary-foreground disabled:opacity-50"
      />
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-card-foreground dark:text-muted-foreground/60">
        {label}
      </label>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-border px-3 py-1.5 text-sm text-foreground dark:border-white/10 dark:bg-background dark:text-primary-foreground"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// ============================================================
// TYPOLOGIES TAB
// ============================================================
function TypologiesTab({ marketCode }: { marketCode: string }) {
  const { t } = useLanguage();
  const typology = getConstructionTypology(marketCode);
  const wallMethodology = resolveWallMethodology(marketCode);
  const typologyProfile = resolveTypologyProfile(marketCode);
  const electrical = getElectricalProfile(marketCode);
  const plumbing = getPlumbingProfile(marketCode);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <h2 className="text-lg font-bold text-foreground">
          Structural Typology: {typology.name}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Standard:{" "}
          <span className="font-semibold text-foreground">
            {typology.applicableStandards}
          </span>
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 text-sm">
          <div className="rounded-lg bg-muted/40 p-3">
            <span className="block text-xs uppercase font-semibold text-muted-foreground">
              {t("Structural System")}
            </span>
            <span className="mt-1 block text-foreground">
              {typology.primaryStructuralSystem}
            </span>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <span className="block text-xs uppercase font-semibold text-muted-foreground">
              {t("Wall Assembly")}
            </span>
            <span className="mt-1 block text-foreground">
              {typology.wallTypology}
            </span>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <span className="block text-xs uppercase font-semibold text-muted-foreground">
              {t("Foundation Typology")}
            </span>
            <span className="mt-1 block text-foreground">
              {typology.foundationTypology}
            </span>
          </div>
          <div className="rounded-lg bg-muted/40 p-3">
            <span className="block text-xs uppercase font-semibold text-muted-foreground">
              {t("Roof System")}
            </span>
            <span className="mt-1 block text-foreground">
              {typology.roofTypology}
            </span>
          </div>
        </div>
        <p className="mt-4 text-xs italic text-muted-foreground border-l-2 border-primary/40 pl-3">
          {typology.disclaimer}
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-foreground">
            {t("Wall Construction Methodology")} ({wallMethodology.marketCode})
          </h3>
          <span className="font-mono text-xs text-muted-foreground">
            {wallMethodology.source}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {wallMethodology.methodSummary}
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-3 text-xs">
          <div className="rounded-lg bg-muted/40 p-3">
            <span className="block font-semibold uppercase text-muted-foreground">
              {t("Foundation Wall")}
            </span>
            <span className="mt-1 block font-medium text-foreground">
              {wallMethodology.foundationWall.description}
            </span>
            <span className="text-muted-foreground">
              Nominal: {wallMethodology.foundationWall.thicknessMm} mm
            </span>
          </div>

          <div className="rounded-lg bg-muted/40 p-3">
            <span className="block font-semibold uppercase text-muted-foreground">
              {t("External Wall")}
            </span>
            <span className="mt-1 block font-medium text-foreground">
              {wallMethodology.externalWall.description}
            </span>
            <span className="text-muted-foreground">
              Nominal: {wallMethodology.externalWall.thicknessMm} mm
            </span>
          </div>

          <div className="rounded-lg bg-muted/40 p-3">
            <span className="block font-semibold uppercase text-muted-foreground">
              {t("Partition Wall")}
            </span>
            <span className="mt-1 block font-medium text-foreground">
              {wallMethodology.partitionWall.description}
            </span>
            <span className="text-muted-foreground">
              Nominal: {wallMethodology.partitionWall.thicknessMm} mm
            </span>
          </div>
        </div>

        <div className="mt-4 border-t border-border/40 pt-3">
          <span className="block text-xs font-semibold text-muted-foreground">
            {t("Supported Building Typologies")} (
            {typologyProfile.typologies.length})
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {typologyProfile.typologies.map((item) => (
              <span
                key={item.typeCode}
                className={
                  item.typeCode === typologyProfile.defaultType
                    ? "rounded px-2 py-0.5 text-xs font-medium bg-primary text-primary-foreground"
                    : "rounded px-2 py-0.5 text-xs font-medium bg-muted text-muted-foreground"
                }
              >
                {item.label}
                {item.typeCode === typologyProfile.defaultType
                  ? " (Default)"
                  : ""}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <h3 className="font-bold text-foreground">
            {t("Electrical Engineering Profile")}
          </h3>
          <p className="text-xs text-muted-foreground">
            {electrical.standardsRef}
          </p>
          <div className="mt-3 space-y-2 text-xs">
            <div>
              <span className="font-semibold text-foreground">Supply:</span>{" "}
              {electrical.nominalVoltage} ({electrical.frequencyHz}Hz)
            </div>
            <div>
              <span className="font-semibold text-foreground">
                Wiring Method:
              </span>{" "}
              {electrical.primaryWiringMethod}
            </div>
            <div>
              <span className="font-semibold text-foreground">
                Branch Circuits:
              </span>{" "}
              {electrical.lightingConductorSize} /{" "}
              {electrical.socketConductorSize}
            </div>
            <div>
              <span className="font-semibold text-foreground">Protection:</span>{" "}
              {electrical.protectionDevices}
            </div>
            <div>
              <span className="font-semibold text-foreground">
                Reels / Units:
              </span>{" "}
              {electrical.cableReelSize} ({electrical.runDistanceUnit})
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <h3 className="font-bold text-foreground">
            {t("Plumbing Engineering Profile")}
          </h3>
          <p className="text-xs text-muted-foreground">
            {plumbing.standardsRef}
          </p>
          <div className="mt-3 space-y-2 text-xs">
            <div>
              <span className="font-semibold text-foreground">
                Water Supply:
              </span>{" "}
              {plumbing.waterSupplyMaterial}
            </div>
            <div>
              <span className="font-semibold text-foreground">
                Drainage DWV:
              </span>{" "}
              {plumbing.drainageDwvMaterial}
            </div>
            <div>
              <span className="font-semibold text-foreground">
                Sizing Format:
              </span>{" "}
              {plumbing.nominalSizingFormat}
            </div>
            <div>
              <span className="font-semibold text-foreground">
                Drainage Slope:
              </span>{" "}
              {plumbing.drainageSlopeRule}
            </div>
            <div>
              <span className="font-semibold text-foreground">
                Commercial Lengths:
              </span>{" "}
              {plumbing.standardPipePurchasingLength} (
              {plumbing.runDistanceUnit})
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// DATA CONSISTENCY
// ============================================================

/**
 * Reads the market registries and shows where a fallback is firing. A market
 * whose masonry, cement bag, timber, electrical or plumbing data came from
 * somewhere else is listed first, with the reason spelled out, because those
 * are the markets whose calculator answers cannot be trusted yet.
 */
function ConsistencyTab() {
  const { t } = useLanguage();
  const rows = marketConsistencyRows();
  const summary = consistencySummary(rows);
  const ordered = [...rows].sort(
    (a, b) => b.gaps.length - a.gaps.length || a.market.localeCompare(b.market),
  );

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            ["Markets checked", summary.total, "text-card-foreground"],
            ["Complete", summary.complete, "text-emerald-600"],
            ["With gaps", summary.withGaps, "text-amber-600"],
            ["Fallbacks firing", summary.fallbacks, "text-amber-600"],
          ] as const
        ).map(([label, value, tone]) => (
          <div
            key={label}
            className="rounded-xl border border-border bg-card p-4"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t(label)}
            </p>
            <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3">
        {ordered.map((row) => (
          <div
            key={row.market}
            className="rounded-xl border border-border bg-card p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-bold tracking-wide">
                {row.market}
              </span>
              <p className="min-w-0 text-sm font-semibold">{row.name}</p>
              {row.gaps.length === 0 ? (
                <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                  <ShieldCheck className="h-3.5 w-3.5" /> {t("Complete")}
                </span>
              ) : (
                <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {row.gaps.length} {t("gaps")}
                </span>
              )}
            </div>

            <dl className="mt-3 grid min-w-0 grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ["Masonry", row.masonryUnit ?? "none"],
                  ["Cement bag", `${row.bagKg} kg`],
                  ["Timber", row.timberSection ?? "no table"],
                  ["Supply", row.voltage],
                  ["Frequency", `${row.frequencyHz} Hz`],
                  ["Water pipe", row.supplyMaterial],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex min-w-0 gap-1">
                  <dt className="shrink-0 text-muted-foreground">
                    {t(label)}:
                  </dt>
                  <dd className="min-w-0 break-words">{value}</dd>
                </div>
              ))}
            </dl>

            {row.gaps.length > 0 ? (
              <ul className="mt-3 space-y-1 border-t border-border pt-3 text-xs text-amber-700 dark:text-amber-400">
                {row.gaps.map((gap) => (
                  <li key={gap} className="min-w-0 break-words">
                    {gap}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// PRICE ROLE COVERAGE
// ============================================================

/**
 * The engines ask for a role, not a product. A market with no mapping for a
 * role cannot price that line, and a mapping whose product has no price in the
 * market is the same dead end one step later. Both are listed against the
 * market they belong to, fewest priced roles first.
 */
function PriceRoleCoverageTab() {
  const { t } = useLanguage();
  const rows = roleCoverageByMarket();
  const summary = roleCoverageSummary(rows);
  const ordered = [...rows].sort(
    (a, b) => a.priced - b.priced || a.market.localeCompare(b.market),
  );

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            ["Markets in book", summary.markets, "text-card-foreground"],
            ["Engine roles", summary.roles, "text-card-foreground"],
            ["Unpriced mappings", summary.unpricedSlots, "text-amber-600"],
            [
              "Roles mapped nowhere",
              summary.unmappedEverywhere.length,
              "text-amber-600",
            ],
          ] as const
        ).map(([label, value, tone]) => (
          <div
            key={label}
            className="rounded-xl border border-border bg-card p-4"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t(label)}
            </p>
            <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
          </div>
        ))}
      </div>

      {summary.unmappedEverywhere.length > 0 ? (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
          <p className="font-semibold">{t("Roles no market maps")}</p>
          <p className="mt-1 break-words">
            {summary.unmappedEverywhere.join(", ")}
          </p>
        </div>
      ) : null}

      <div className="grid gap-3">
        {ordered.map((row) => (
          <details
            key={row.market}
            className="rounded-xl border border-border bg-card p-4"
          >
            <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-bold tracking-wide">
                {row.market}
              </span>
              <span className="font-semibold">
                {row.priced}/{summary.roles} {t("roles priced")}
              </span>
              {row.unpriced.length > 0 ? (
                <span className="text-xs text-amber-600">
                  {row.unpriced.length} {t("mapped but unpriced")}
                </span>
              ) : null}
              {row.lowConfidence > 0 ? (
                <span className="text-xs text-muted-foreground">
                  {row.lowConfidence} {t("low confidence")}
                </span>
              ) : null}
              {row.thinBook ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {t("book too thin to estimate")}
                </span>
              ) : null}
            </summary>

            <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
              {row.entries.map((entry) => (
                <li key={entry.role} className="flex min-w-0 items-start gap-1">
                  <span
                    className={
                      entry.priced
                        ? "shrink-0 text-emerald-600"
                        : entry.slug
                          ? "shrink-0 text-amber-600"
                          : "shrink-0 text-muted-foreground/60"
                    }
                    aria-hidden
                  >
                    {entry.priced ? "\u2713" : entry.slug ? "!" : "\u00b7"}
                  </span>
                  <span className="min-w-0 break-words">
                    <span className="font-medium">{entry.role}</span>
                    <span className="text-muted-foreground">
                      {entry.name
                        ? ` \u2192 ${entry.name}`
                        : ` ${t("unmapped")}`}
                    </span>
                    {!entry.priced && entry.pricedIn.length > 0 ? (
                      <span className="text-amber-600">
                        {` (${t("priced in")} ${entry.pricedIn.join(", ")} ${t("only")})`}
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
}
