/**
 * The admin switchboard for paid features.
 *
 * Each gate can be sold as a one-time pass of a chosen length, as a monthly or
 * yearly subscription, or both, and the price is set per market in that market's
 * own currency. Nothing is switched on here: every gate arrives off, and the
 * banner says so, because the owner asked to enable these themselves.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, Save } from "lucide-react";

import {
  AdminButton,
  AdminCard,
  AdminHeader,
  AdminInput,
  StateMessage,
} from "@/components/admin/AdminUi";
import { useMarket } from "@/lib/international/market-context";
import {
  COUNTRY_OPTIONS,
  getCountryCurrency,
} from "@/lib/international/countries";
import {
  GATED_FEATURES,
  DEFAULT_FEATURE_GATES,
  type FeatureGate,
  type FeatureGatePrice,
  type GatedFeatureKey,
} from "@/lib/entitlements/feature-gates";
import {
  fetchFeatureGates,
  type GateUnavailableReason,
  saveFeatureGate,
  saveFeatureGatePrice,
} from "@/lib/entitlements/feature-gate-api";

interface Row {
  gate: FeatureGate;
  price: FeatureGatePrice;
}

function priceFor(
  feature: GatedFeatureKey,
  market: string,
  currency: string,
  prices: FeatureGatePrice[],
): FeatureGatePrice {
  const found = prices.find(
    (price) =>
      price.feature_key === feature &&
      price.market.toUpperCase() === market.toUpperCase(),
  );
  return (
    found ?? {
      feature_key: feature,
      market: market.toUpperCase(),
      currency: currency.toUpperCase(),
      pass_price: 0,
      monthly_price: 0,
      yearly_price: 0,
    }
  );
}

export default function AdminFeatureGates() {
  const { market } = useMarket();
  const [marketCode, setMarketCode] = useState(market.marketCode);
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<{ title: string; message: string } | null>(
    null,
  );
  const [unavailable, setUnavailable] = useState(false);
  const [unavailableReason, setUnavailableReason] =
    useState<GateUnavailableReason | null>(null);

  /** The country list, flattened: the market code and the currency it quotes in. */
  const countries = useMemo(
    () =>
      COUNTRY_OPTIONS.flatMap((group) =>
        group.countries.map((country) => ({
          code: country.code,
          name: country.name,
          currency: country.currency,
        })),
      ),
    [],
  );

  const currencyFor = useCallback(
    (code: string) => getCountryCurrency(code),
    [],
  );

  // Rows as last rendered, so a market switch can keep switches not yet saved.
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  // Only the latest market's load may land: switching NG then GH quickly must
  // not leave Nigeria's prices showing (and saving) under "Ghana".
  const loadSeq = useRef(0);

  const load = useCallback(
    async (code: string) => {
      const seq = ++loadSeq.current;
      setLoading(true);
      setError(null);
      try {
        const result = await fetchFeatureGates();
        if (seq !== loadSeq.current) return;
        setUnavailable(result.unavailable);
        setUnavailableReason(
          result.unavailable ? (result.reason ?? "other") : null,
        );
        const next: Record<string, Row> = {};
        for (const feature of GATED_FEATURES) {
          next[feature.key] = {
            // The gate is the same in every market; only the price is per
            // market, so a switch the admin has not saved yet survives.
            gate:
              rowsRef.current[feature.key]?.gate ??
              result.gates[feature.key] ??
              DEFAULT_FEATURE_GATES[feature.key],
            price: priceFor(
              feature.key,
              code,
              currencyFor(code),
              result.prices,
            ),
          };
        }
        setRows(next);
        if (result.unavailable) {
          setError({
            title: "Could not load",
            message:
              result.error ??
              "The feature gate tables are not available on this deployment yet.",
          });
        }
      } catch (e) {
        if (seq !== loadSeq.current) return;
        setError({
          title: "Could not load",
          message: e instanceof Error ? e.message : "Could not load the gates",
        });
      } finally {
        if (seq === loadSeq.current) setLoading(false);
      }
    },
    [currencyFor],
  );

  useEffect(() => {
    void load(marketCode);
  }, [load, marketCode]);

  const enabledCount = useMemo(
    () => Object.values(rows).filter((row) => row.gate.enabled).length,
    [rows],
  );

  const update = (key: string, patch: Partial<Row>) => {
    setRows((current) => ({
      ...current,
      [key]: { ...current[key], ...patch },
    }));
    setSaved(null);
  };

  const save = async (key: string) => {
    const row = rows[key];
    if (!row) return;
    setSaving(key);
    setSaved(null);
    setError(null);
    try {
      const gate = await saveFeatureGate(row.gate);
      const price = await saveFeatureGatePrice(row.price);
      // A save that returns after the admin switched market keeps that
      // market's price on screen; only the gate (market-free) is taken.
      setRows((current) => ({
        ...current,
        [key]: {
          gate,
          price:
            current[key] && current[key].price.market !== price.market
              ? current[key].price
              : price,
        },
      }));
      setSaved(key);
    } catch (e) {
      setError({
        title: "Could not save",
        message: e instanceof Error ? e.message : "Could not save the gate",
      });
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="min-h-screen bg-muted/50">
      <AdminHeader
        title="Paid Features"
        subtitle="Put the plan presets, the plan editor or the heavy structural calculators behind a one-time pass, a subscription, or both. Every feature ships switched off."
      />
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <AdminCard>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {enabledCount === 0
                ? "Nothing is switched on. Every one of these features is free right now."
                : `${enabledCount} feature${enabledCount === 1 ? " is" : "s are"} switched on.`}
            </p>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Prices for</span>
              <select
                value={marketCode}
                onChange={(event) => setMarketCode(event.target.value)}
                aria-label="Market to price for"
                className="rounded-lg border border-input bg-background px-3 py-1.5 text-sm"
              >
                {countries.map((entry) => (
                  <option key={entry.code} value={entry.code}>
                    {entry.name} ({entry.currency})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </AdminCard>

        {loading ? (
          <StateMessage
            type="loading"
            title="Loading"
            message="Reading the gates"
          />
        ) : null}
        {error ? (
          <StateMessage
            type="error"
            title={error.title}
            message={error.message}
          />
        ) : null}
        {unavailable ? (
          <AdminCard>
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {unavailableReason === "permission"
                ? "The database is refusing this site access to the gate tables (their table grants are missing). Apply migration 20261227160000_feature_gates_grants.sql. Until then every feature stays free, which is the safe direction."
                : unavailableReason === "missing"
                  ? "The gate tables are not on this deployment yet. Until the migration runs, every feature stays free, which is the safe direction."
                  : "The gate tables could not be read right now. Until they can, every feature stays free, which is the safe direction."}
            </p>
          </AdminCard>
        ) : null}

        {GATED_FEATURES.map((feature) => {
          const row = rows[feature.key];
          if (!row) return null;
          const { gate, price } = row;
          return (
            <AdminCard key={feature.key}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    {feature.label}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {feature.description}
                  </p>
                  {feature.tools.length > 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {feature.tools.length} calculators:{" "}
                      {feature.tools.join(", ")}
                    </p>
                  ) : null}
                </div>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={gate.enabled}
                    onChange={(event) =>
                      update(feature.key, {
                        gate: { ...gate, enabled: event.target.checked },
                      })
                    }
                    aria-label={`Charge for ${feature.label}`}
                  />
                  Charge for this
                </label>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <fieldset className="rounded-lg border border-border p-3">
                  <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    One-time pass
                  </legend>
                  <label className="mt-2 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={gate.pass_enabled}
                      onChange={(event) =>
                        update(feature.key, {
                          gate: { ...gate, pass_enabled: event.target.checked },
                        })
                      }
                      aria-label={`Sell a one-time pass for ${feature.label}`}
                    />
                    Sell a pass
                  </label>
                  <label className="mt-3 block text-sm">
                    <span className="text-muted-foreground">Days</span>
                    <AdminInput
                      type="number"
                      min={1}
                      value={gate.pass_days}
                      aria-label={`Pass days for ${feature.label}`}
                      onChange={(event) =>
                        update(feature.key, {
                          gate: {
                            ...gate,
                            pass_days: Number(event.target.value) || 1,
                          },
                        })
                      }
                    />
                  </label>
                  <label className="mt-3 block text-sm">
                    <span className="text-muted-foreground">
                      Pass price ({price.currency})
                    </span>
                    <AdminInput
                      type="number"
                      min={0}
                      value={price.pass_price}
                      aria-label={`Pass price for ${feature.label}`}
                      onChange={(event) =>
                        update(feature.key, {
                          price: {
                            ...price,
                            pass_price: Number(event.target.value) || 0,
                          },
                        })
                      }
                    />
                  </label>
                </fieldset>

                <fieldset className="rounded-lg border border-border p-3">
                  <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Subscription
                  </legend>
                  <label className="mt-2 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={gate.subscription_enabled}
                      onChange={(event) =>
                        update(feature.key, {
                          gate: {
                            ...gate,
                            subscription_enabled: event.target.checked,
                          },
                        })
                      }
                      aria-label={`Sell a subscription for ${feature.label}`}
                    />
                    Include in a subscription
                  </label>
                  <label className="mt-3 block text-sm">
                    <span className="text-muted-foreground">
                      Monthly ({price.currency})
                    </span>
                    <AdminInput
                      type="number"
                      min={0}
                      value={price.monthly_price}
                      aria-label={`Monthly price for ${feature.label}`}
                      onChange={(event) =>
                        update(feature.key, {
                          price: {
                            ...price,
                            monthly_price: Number(event.target.value) || 0,
                          },
                        })
                      }
                    />
                  </label>
                  <label className="mt-3 block text-sm">
                    <span className="text-muted-foreground">
                      Yearly ({price.currency})
                    </span>
                    <AdminInput
                      type="number"
                      min={0}
                      value={price.yearly_price}
                      aria-label={`Yearly price for ${feature.label}`}
                      onChange={(event) =>
                        update(feature.key, {
                          price: {
                            ...price,
                            yearly_price: Number(event.target.value) || 0,
                          },
                        })
                      }
                    />
                  </label>
                </fieldset>
              </div>

              {gate.enabled &&
              !gate.pass_enabled &&
              !gate.subscription_enabled ? (
                <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                  <AlertCircle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden
                  />
                  Switched on with nothing to sell leaves the feature free, on
                  purpose: a page nobody can buy is an outage, not a paywall.
                </p>
              ) : null}

              <div className="mt-4 flex items-center gap-3">
                <AdminButton
                  onClick={() => void save(feature.key)}
                  disabled={saving === feature.key}
                >
                  <Save className="mr-1.5 h-4 w-4" aria-hidden />
                  {saving === feature.key ? "Saving" : "Save"}
                </AdminButton>
                {saved === feature.key ? (
                  <span className="flex items-center gap-1 text-sm text-emerald-600">
                    <Check className="h-4 w-4" aria-hidden /> Saved
                  </span>
                ) : null}
              </div>
            </AdminCard>
          );
        })}
      </div>
    </div>
  );
}
