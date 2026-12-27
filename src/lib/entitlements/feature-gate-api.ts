/**
 * Reading and writing the feature gates.
 *
 * The tables may not exist yet on a deployment that has not run the migration, so
 * every read falls back to the shipped defaults (all off) and every write reports
 * what went wrong instead of throwing into a page. A missing table means "nothing
 * is paid for", which is the safe direction: it can never lock a visitor out.
 */

import { supabase } from "@/lib/supabase";
import {
  DEFAULT_FEATURE_GATES,
  normaliseGate,
  type FeatureGate,
  type FeatureGatePrice,
  type GatedFeatureKey,
} from "./feature-gates";

export interface GateLoadResult {
  gates: Record<string, FeatureGate>;
  prices: FeatureGatePrice[];
  /** True when the tables could not be read, so the caller can say so. */
  unavailable: boolean;
  error: string | null;
  /**
   * Why the read failed, when it did: the tables are not created yet, the
   * database refuses the site access to them (missing grants), or anything else.
   */
  reason?: GateUnavailableReason | null;
}

export type GateUnavailableReason = "missing" | "permission" | "other";

interface ReadError {
  code?: string | null;
  message?: string | null;
}

export function classifyGateError(
  error: ReadError | null | undefined,
): GateUnavailableReason | null {
  if (!error) return null;
  const code = String(error.code ?? "");
  const message = String(error.message ?? "");
  if (code === "42501" || /permission denied/i.test(message)) {
    return "permission";
  }
  if (
    code === "42P01" ||
    code === "PGRST205" ||
    /does not exist|could not find the table/i.test(message)
  ) {
    return "missing";
  }
  return "other";
}

function defaults(): Record<string, FeatureGate> {
  return { ...DEFAULT_FEATURE_GATES };
}

function normalisePrice(
  row: Partial<FeatureGatePrice> | null,
): FeatureGatePrice | null {
  if (!row || !row.feature_key || !row.market) return null;
  const currency = String(row.currency ?? "").toUpperCase();
  if (!currency) return null;
  return {
    feature_key: String(row.feature_key),
    market: String(row.market).toUpperCase(),
    currency,
    pass_price: Number(row.pass_price ?? 0),
    monthly_price: Number(row.monthly_price ?? 0),
    yearly_price: Number(row.yearly_price ?? 0),
  };
}

export async function fetchFeatureGates(): Promise<GateLoadResult> {
  const [gatesResult, pricesResult] = await Promise.all([
    supabase.from("feature_gates").select("*"),
    supabase.from("feature_gate_prices").select("*"),
  ]);

  const unavailable = Boolean(gatesResult.error || pricesResult.error);
  const gates = defaults();
  for (const row of (gatesResult.data ?? []) as Partial<FeatureGate>[]) {
    const gate = normaliseGate(row);
    if (!gate) continue;
    if (!(gate.feature_key in gates)) continue;
    gates[gate.feature_key] = gate;
  }
  const prices = ((pricesResult.data ?? []) as Partial<FeatureGatePrice>[])
    .map(normalisePrice)
    .filter((price): price is FeatureGatePrice => price !== null);

  const firstError = gatesResult.error ?? pricesResult.error ?? null;
  return {
    gates,
    prices,
    unavailable,
    error: firstError?.message ?? null,
    reason: classifyGateError(firstError),
  };
}

export async function saveFeatureGate(gate: FeatureGate): Promise<FeatureGate> {
  const payload = {
    feature_key: gate.feature_key,
    enabled: gate.enabled,
    pass_enabled: gate.pass_enabled,
    pass_days: Math.max(1, Math.round(gate.pass_days)),
    subscription_enabled: gate.subscription_enabled,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from("feature_gates")
    .upsert(payload, { onConflict: "feature_key" })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return normaliseGate(data as Partial<FeatureGate>) ?? gate;
}

export async function saveFeatureGatePrice(
  price: FeatureGatePrice,
): Promise<FeatureGatePrice> {
  const payload = {
    feature_key: price.feature_key,
    market: price.market.toUpperCase(),
    currency: price.currency.toUpperCase(),
    pass_price: Math.max(0, price.pass_price),
    monthly_price: Math.max(0, price.monthly_price),
    yearly_price: Math.max(0, price.yearly_price),
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from("feature_gate_prices")
    .upsert(payload, { onConflict: "feature_key,market" })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  const saved = normalisePrice(data as Partial<FeatureGatePrice>);
  if (!saved) throw new Error("The saved price could not be read back");
  return saved;
}

/** The gate a feature is in right now, for a page that must decide quickly. */
export function defaultGateFor(feature: GatedFeatureKey): FeatureGate {
  return DEFAULT_FEATURE_GATES[feature];
}
