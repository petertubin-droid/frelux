/**
 * The wall in front of a paid feature, and the door when it is free.
 *
 * Three rules make this safe to put around live pages before anything is for
 * sale:
 *
 *   1. A feature with no gate row, a gate that is off, or a configuration that
 *      could not be read renders its children. A config problem must never take
 *      work away from somebody.
 *   2. An enabled gate with nothing to sell also renders its children, because
 *      locking a page with no way to buy it is not a paywall, it is an outage.
 *   3. Only an enabled gate with a price and no live purchase shows the wall, and
 *      the wall names the feature, the pass length and the price in the visitor's
 *      own market currency.
 *
 * Purchases are read from the viewer's own record; an expired pass is not access.
 */

import { UpgradeLink } from "@/components/app/UpgradeLink";
import { IN_APP_UNAVAILABLE } from "@/components/app/upgrade-copy";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";

import { readEntitlement, subscribeEntitlement } from "@/lib/entitlement-store";
import { useMarket } from "@/lib/international/market-context";
import {
  DEFAULT_FEATURE_GATES,
  featureDefinition,
  gateFor,
  priceForMarket,
  resolveFeatureAccess,
  type FeatureGate as Gate,
  type FeatureGatePrice,
  type FeaturePurchase,
  type GatedFeatureKey,
} from "@/lib/entitlements/feature-gates";
import { fetchFeatureGates } from "@/lib/entitlements/feature-gate-api";

export interface FeatureGateProps {
  feature: GatedFeatureKey;
  children: ReactNode;
  /** The viewer's passes and subscriptions. Empty until a purchase exists. */
  purchases?: FeaturePurchase[];
  /** Fixed clock, for tests and for a server render. */
  now?: Date;
}

interface Loaded {
  gates: Record<string, Gate>;
  prices: FeatureGatePrice[];
  unavailable: boolean;
}

const NOTHING_LOADED: Loaded = {
  gates: { ...DEFAULT_FEATURE_GATES },
  prices: [],
  unavailable: false,
};

export default function FeatureGate({
  feature,
  children,
  purchases = [],
  now,
}: FeatureGateProps) {
  const { market } = useMarket();
  const [loaded, setLoaded] = useState<Loaded>(NOTHING_LOADED);
  const [entitlement, setEntitlement] = useState(readEntitlement);

  useEffect(
    () => subscribeEntitlement(() => setEntitlement(readEntitlement())),
    [],
  );

  useEffect(() => {
    let live = true;
    fetchFeatureGates()
      .then((result) => {
        if (!live) return;
        setLoaded({
          gates: result.gates,
          prices: result.prices,
          unavailable: result.unavailable,
        });
      })
      .catch(() => {
        // A failed read leaves every gate off, which keeps the page open.
        if (live) setLoaded(NOTHING_LOADED);
      });
    return () => {
      live = false;
    };
  }, []);

  const gate = gateFor(feature, loaded.gates);
  const definition = featureDefinition(feature);
  const price = priceForMarket(loaded.prices, feature, market.marketCode);

  const access = useMemo(
    () =>
      resolveFeatureAccess({
        gate,
        purchases,
        isAdmin: entitlement.isAdmin,
        now,
      }),
    [gate, purchases, entitlement.isAdmin, now],
  );

  // A subscription bought elsewhere in the product counts when this gate sells
  // subscriptions. A pass is never inferred from it.
  const subscriptionCovers =
    gate.enabled &&
    gate.subscription_enabled &&
    (entitlement.isPaid || entitlement.isAdmin);
  const priced = Boolean(
    price &&
    ((gate.pass_enabled && price.pass_price > 0) ||
      (gate.subscription_enabled &&
        (price.monthly_price > 0 || price.yearly_price > 0))),
  );

  if (access.allowed || subscriptionCovers || !priced) {
    return <>{children}</>;
  }

  const label = definition?.label ?? feature;
  const currency = price?.currency ?? "";

  return (
    <section
      className="mx-auto my-10 max-w-xl rounded-2xl border border-border bg-card p-6 text-center"
      aria-label={`${label} is a paid feature`}
      data-testid={`feature-gate-${feature}`}
    >
      <Lock
        className="mx-auto h-6 w-6 text-muted-foreground"
        aria-hidden="true"
      />
      <h2 className="mt-3 text-lg font-semibold text-foreground">
        {label} is a paid feature
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {definition?.description}
      </p>

      <dl className="mt-5 space-y-2 text-sm">
        {gate.pass_enabled && price && price.pass_price > 0 && (
          <div className="flex items-baseline justify-between gap-3 rounded-lg border border-border px-3 py-2">
            <dt className="text-foreground">
              One-time pass, {gate.pass_days} days
            </dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {currency} {price.pass_price.toLocaleString()}
            </dd>
          </div>
        )}
        {gate.subscription_enabled && price && price.monthly_price > 0 && (
          <div className="flex items-baseline justify-between gap-3 rounded-lg border border-border px-3 py-2">
            <dt className="text-foreground">Monthly</dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {currency} {price.monthly_price.toLocaleString()} / month
            </dd>
          </div>
        )}
        {gate.subscription_enabled && price && price.yearly_price > 0 && (
          <div className="flex items-baseline justify-between gap-3 rounded-lg border border-border px-3 py-2">
            <dt className="text-foreground">Yearly</dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {currency} {price.yearly_price.toLocaleString()} / year
            </dd>
          </div>
        )}
      </dl>

      <p className="mt-4 text-xs text-muted-foreground">
        Prices are shown in {market.currencyCode} for {market.countryName}.
        Checkout is not connected yet, so nothing is charged here.
      </p>
      <UpgradeLink
        inAppFallback={
          <p className="text-sm text-muted-foreground">{IN_APP_UNAVAILABLE}</p>
        }
        to="/pricing"
        className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
      >
        See plans
      </UpgradeLink>
    </section>
  );
}
