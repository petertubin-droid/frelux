/**
 * FRELUX Heat Comfort (Future Engine 6)
 *
 * Compares how two finish choices affect indoor heat comfort
 * via admin-configured solar reflectance (albedo) factors.
 *
 * - The comparison is produced ONLY by calculateHeatComfort.
 *   This page renders; it never scores a finish itself.
 * - Finishes without a configured albedo are refused with a
 *   clear message - never scored with an assumed reflectance.
 */

import { useEffect, useState, useCallback } from "react";
import MissingFieldsNotice from "@/components/ui/MissingFieldsNotice";
import { useCalculatorFeedback } from "@/hooks/useCalculatorFeedback";
import { missingField } from "@/lib/forms/missing-fields";
import { track } from "@/lib/analytics";
import { getSafeError } from "@/lib/safeError";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import {
  fetchThermalFinishFactors,
  fetchCalcRules,
} from "@/lib/estimation/queries";
import {
  calculateHeatComfort,
  type HeatComfortResult,
} from "@/lib/estimation/heat-comfort-engine";
import type {
  ThermalFinishFactor,
  EstimationCalcRule,
} from "@/types/estimation";
import AdSlot from "@/components/ui/AdSlot";
import { useLanguage } from "@/lib/i18n";
import { useAreaUnit } from "@/lib/use-length-unit";

export default function HeatComfort() {
  const { t } = useLanguage();

  const [factors, setFactors] = useState<ThermalFinishFactor[]>([]);
  const [rules, setRules] = useState<EstimationCalcRule[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [surfaceType, setSurfaceType] = useState<"roof" | "wall">("roof");
  const [area, setArea] = useState("100");
  // Visitors measure a roof or wall in the unit they read; the engine takes
  // square metres, so the field converts at the edge.
  // Square metres first here: the hand-verified defaults and the engine's
  // published basis are metric, and the visitor can switch to square feet.
  const areaUnit = useAreaUnit("sqm");
  const [currentCat, setCurrentCat] = useState("");
  const [proposedCat, setProposedCat] = useState("");
  const [result, setResult] = useState<HeatComfortResult | null>(null);
  const { fieldsRef, resultsRef, missing, handleCalculate, reportMissing } =
    useCalculatorFeedback<HTMLDivElement>();

  const load = useCallback(async () => {
    const f = await fetchThermalFinishFactors(true);
    if (f.error)
      setLoadError(
        getSafeError(f.error, "Failed to load thermal finish factors."),
      );
    else setFactors(f.data);
    const rl = await fetchCalcRules("heat_comfort");
    setRules(rl.data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const surfaceFactors = factors.filter((f) => f.surface_type === surfaceType);

  const run = () => {
    // The button used to sit disabled until both finishes were picked, so an
    // empty form gave no reason at all. It now runs and names what it needs.
    const areaValue = Number(area);
    const gaps = [
      // A blank box used to reach the engine as 0 and come back as a bare
      // warning, with nothing pointing at the field to fix.
      ...(area.trim() !== "" && Number.isFinite(areaValue) && areaValue > 0
        ? []
        : [missingField("heat-area", "Surface area (more than zero)")]),
      ...(currentCat ? [] : [missingField("heat-current", "Current finish")]),
      ...(proposedCat
        ? []
        : [missingField("heat-proposed", "Proposed finish")]),
    ];
    if (gaps.length > 0) {
      setResult(null);
      reportMissing(gaps);
      return;
    }
    setResult(null);
    const factorMap: Record<string, { solar_reflectance: number }> = {};
    for (const f of factors)
      factorMap[`${f.surface_type}:${f.category}`] = {
        solar_reflectance: f.solar_reflectance,
      };

    const r = calculateHeatComfort({
      surface_type: surfaceType,
      area_sqm: areaUnit.toSqm(area),
      current_category: currentCat,
      proposed_category: proposedCat,
      factors: factorMap,
      rules,
    });
    setResult(r);
    if (r.ok) track("heat_compared");
  };

  return (
    <ToolShell route="/heat-comfort" hideDisclaimer>
      <Container>
        <div className="space-y-6">
          {loadError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
              {loadError}
            </div>
          )}

          <div
            ref={fieldsRef}
            className="rounded-lg border border-border bg-card p-4 dark:border-white/5"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium">
                {t("Surface type")}
                <select
                  className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                  value={surfaceType}
                  onChange={(e) => {
                    setSurfaceType(e.target.value as "roof" | "wall");
                    setCurrentCat("");
                    setProposedCat("");
                    setResult(null);
                  }}
                >
                  <option value="roof">{t("Roof")}</option>
                  <option value="wall">{t("Wall")}</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Surface area ({areaUnit.label})
                <span className="flex gap-2">
                  <input
                    id="heat-area"
                    type="number"
                    min="0"
                    step="any"
                    className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 font-normal"
                    value={area}
                    onChange={(e) => {
                      // A comparison worked for the old area must not stay
                      // on screen beside the new figure.
                      setArea(e.target.value);
                      setResult(null);
                    }}
                  />
                  <select
                    aria-label="Area unit"
                    className="rounded-lg border border-border bg-background px-2 py-2 font-normal"
                    value={areaUnit.unit}
                    onChange={(e) => {
                      // The typed number now means a different area, so the
                      // old result no longer describes it.
                      areaUnit.setUnit(e.target.value as "sqft" | "sqm");
                      setResult(null);
                    }}
                  >
                    <option value="sqft">sq ft</option>
                    <option value="sqm">m²</option>
                  </select>
                </span>
              </label>
              <label className="grid gap-1 text-sm font-medium">
                {t("Current finish")}
                <select
                  id="heat-current"
                  aria-label={t("Current finish")}
                  className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                  value={currentCat}
                  onChange={(e) => {
                    setCurrentCat(e.target.value);
                    setResult(null);
                  }}
                >
                  <option value="">{t("Select the current finish")}</option>
                  {surfaceFactors.map((f) => (
                    <option key={f.id} value={f.category}>
                      {f.category_label ?? f.category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-medium">
                {t("Proposed finish")}
                <select
                  id="heat-proposed"
                  aria-label={t("Proposed finish")}
                  className="rounded-lg border border-border bg-background px-3 py-2 font-normal"
                  value={proposedCat}
                  onChange={(e) => {
                    setProposedCat(e.target.value);
                    setResult(null);
                  }}
                >
                  <option value="">{t("Select the proposed finish")}</option>
                  {surfaceFactors.map((f) => (
                    <option key={f.id} value={f.category}>
                      {f.category_label ?? f.category}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <MissingFieldsNotice fields={missing} />

            <button
              type="button"
              onClick={() => handleCalculate(run)}
              className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              {t("Compare finishes")}
            </button>
          </div>

          {result && !result.ok && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
              {result.warnings.map((w, i) => (
                <p key={i} className="text-sm text-muted-foreground">
                  {w}
                </p>
              ))}
            </div>
          )}

          {result?.ok && (
            <div ref={resultsRef} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Current albedo")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">
                    {result.current_albedo}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    absorbs {result.current_absorbed_fraction} of solar energy
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Proposed albedo")}
                  </p>
                  <p className="mt-1 text-xl font-semibold">
                    {result.proposed_albedo}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    absorbs {result.proposed_absorbed_fraction} of solar energy
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Energy delta")}
                  </p>
                  <p
                    className={`mt-1 text-xl font-semibold ${result.daily_energy_delta_kwh! > 0 ? "text-emerald-600 dark:text-emerald-400" : result.daily_energy_delta_kwh! < 0 ? "text-destructive" : ""}`}
                  >
                    {result.daily_energy_delta_kwh! > 0 ? "+" : ""}
                    {result.daily_energy_delta_kwh} kWh/day
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {result.daily_energy_delta_kwh! < 0
                      ? "extra solar energy absorbed"
                      : "solar energy no longer absorbed"}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5">
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    {t("Effect")}
                  </p>
                  <p
                    className={`mt-1 text-xl font-semibold ${result.direction === "cooler" ? "text-emerald-600 dark:text-emerald-400" : result.direction === "warmer" ? "text-destructive" : ""}`}
                  >
                    {result.direction === "cooler"
                      ? "Cooler"
                      : result.direction === "warmer"
                        ? "Warmer"
                        : "No change"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {result.reduction_percent === null
                      ? "percentage not computable"
                      : result.reduction_percent < 0
                        ? // "-56.25% reduction" read as a double negative.
                          `${Math.abs(result.reduction_percent)}% more energy absorbed`
                        : `${result.reduction_percent}% absorbed-energy reduction`}
                  </p>
                </div>
              </div>

              {result.warnings.length > 0 && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
                  {result.warnings.map((w, i) => (
                    <p key={i} className="text-sm text-muted-foreground">
                      {w}
                    </p>
                  ))}
                </div>
              )}

              {result.direction === "warmer" ? (
                // "Below the threshold for a meaningful cooling benefit" made
                // a warmer finish sound like a small gain.
                <p className="text-sm font-medium text-destructive">
                  No cooling benefit: the proposed finish absorbs more heat.
                </p>
              ) : (
                result.meaningful_benefit !== null && (
                  <p
                    className={`text-sm font-medium ${result.meaningful_benefit ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}
                  >
                    {result.meaningful_benefit
                      ? "Above the configured threshold: a meaningful cooling benefit."
                      : "Below the configured threshold for a meaningful cooling benefit."}
                  </p>
                )
              )}

              <details className="rounded-lg border border-border bg-card p-4 text-sm dark:border-white/5">
                <summary className="cursor-pointer font-medium">
                  {t("How this was determined")}
                </summary>
                <ul className="mt-2 space-y-1">
                  {result.steps.map((s, i) => (
                    <li key={i}>
                      <span className="font-medium">{s.label}:</span>{" "}
                      <span className="text-muted-foreground">{s.detail}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}
        </div>
        <AdSlot slotKey="calculator_mid" className="mt-8" />
        <AdSlot slotKey="calculator_native" className="mt-8" />
      </Container>
    </ToolShell>
  );
}
