/**
 * Coverage rates, in one place.
 *
 * Every litre a paint calculator quotes comes from a coverage rate, and until
 * now those rates lived in three places and, where none was set, in the source
 * code. This screen is the one place an administrator sets them, and the
 * calculator obeys what is set here: quality, then paint type, then the
 * fallback rule. Nothing is quoted from a number in the code.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/shadcn/button";
import { classNames } from "@/lib/utils";
import {
  coverageInM2PerLitre,
  coverageRuleRate,
  coverageSourceLabel,
  validateCoverageRate,
  COVERAGE_UNCONFIGURED_MESSAGE,
} from "@/lib/estimation/paint-coverage";
import { getCoverageUnitLabel } from "@/lib/estimation/paint-engine";
import type { DbPaintType } from "@/types/database";
import type {
  EstimationCalcRule,
  EstimationProductQuality,
} from "@/types/estimation";

const RULE_KEY = "paint_coverage_rate";
const RULE_CALCULATOR = "paint";

interface QualityRow extends EstimationProductQuality {
  productName: string;
}

type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "error"; message: string };

const LITRE_UNIT = "m2_per_liter";
const NOT_SAVED_MESSAGE =
  "Not saved: no row was changed. Your account may not be allowed to edit this rate.";

function isLitreUnit(unit: string | null | undefined) {
  return !unit || unit === LITRE_UNIT;
}

/**
 * Every box on this screen is in m² per litre per coat, because that is what
 * the validator checks. A rate saved in another unit (m² per gallon, m² per
 * bucket, ft² per gallon) is shown as saved and offered in m²/L; saving it
 * stores m²/L, so the number and its unit can never disagree.
 */
function draftFor(
  value: number | null | undefined,
  unit: string | null | undefined,
) {
  if (value === null || value === undefined || value === 0) return "";
  if (isLitreUnit(unit) || unit === "frelux_calibration") return String(value);
  const converted = coverageInM2PerLitre(value, unit);
  return converted === null ? "" : String(Math.round(converted * 100) / 100);
}

function storedNote(
  value: number | null | undefined,
  unit: string | null | undefined,
) {
  if (!value || isLitreUnit(unit)) return null;
  const label = getCoverageUnitLabel(String(unit));
  const converted = coverageInM2PerLitre(value, unit);
  return converted === null || unit === "frelux_calibration"
    ? `Saved as ${value} ${label}.`
    : `Saved as ${value} ${label} (${Math.round(converted * 100) / 100} m²/L). Saving stores m² per litre.`;
}

function errorText(err: unknown) {
  return err instanceof Error && err.message
    ? err.message
    : "Something went wrong. Try again.";
}

export default function AdminCoverageRates() {
  const [types, setTypes] = useState<DbPaintType[]>([]);
  const [qualities, setQualities] = useState<QualityRow[]>([]);
  const [rule, setRule] = useState<EstimationCalcRule | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [save, setSave] = useState<Record<string, SaveState>>({});
  const [ruleDraft, setRuleDraft] = useState("");
  const [ruleSave, setRuleSave] = useState<SaveState>({ kind: "idle" });

  const busy = useRef(new Set<string>());

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [typeRes, productRes, qualityRes, ruleRes] = await Promise.all([
        supabase.from("paint_types").select("*").order("sort_order"),
        supabase.from("estimation_products").select("id, name"),
        supabase.from("estimation_product_quality").select("*"),
        supabase
          .from("estimation_calc_rules")
          .select("*")
          .eq("rule_key", RULE_KEY)
          .eq("calculator_type", RULE_CALCULATOR)
          .maybeSingle(),
      ]);

      const failure =
        typeRes.error ?? productRes.error ?? qualityRes.error ?? ruleRes.error;
      if (failure) {
        setLoadError(failure.message);
        setLoading(false);
        return;
      }

      const productNames = new Map<string, string>(
        (productRes.data ?? []).map((p) => [p.id as string, p.name as string]),
      );
      setTypes((typeRes.data ?? []) as DbPaintType[]);
      setQualities(
        ((qualityRes.data ?? []) as EstimationProductQuality[]).map((q) => ({
          ...q,
          productName: productNames.get(q.product_id) ?? "Unnamed product",
        })),
      );
      // maybeSingle() returns an array in some client versions and a row in
      // others; an array here means "no rule", not "a rule with no fields".
      const rawRule = ruleRes.data as unknown;
      const found =
        rawRule && !Array.isArray(rawRule) && typeof rawRule === "object"
          ? (rawRule as EstimationCalcRule)
          : null;
      setRule(found);
      const ruleValue = found?.rule_value as
        Record<string, unknown> | undefined;
      const numeric =
        ruleValue && typeof ruleValue === "object"
          ? (ruleValue.value ??
            ruleValue.m2_per_litre ??
            ruleValue.coverage_rate)
          : undefined;
      setRuleDraft(
        numeric === undefined || numeric === null || found?.is_active === false
          ? ""
          : String(numeric),
      );
      setDrafts({});
      setSave({});
      setLoading(false);
    } catch (err) {
      // A thrown read (network down) used to leave "Loading coverage rates…"
      // on screen for good.
      setLoadError(errorText(err));
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const typeDrafts = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of types) {
      map[t.id] =
        drafts[`type:${t.id}`] ?? draftFor(t.coverage_rate, t.coverage_unit);
    }
    return map;
  }, [types, drafts]);

  const qualityDrafts = useMemo(() => {
    const map: Record<string, string> = {};
    for (const q of qualities) {
      map[q.id] =
        drafts[`quality:${q.id}`] ?? draftFor(q.coverage, q.coverage_unit);
    }
    return map;
  }, [qualities, drafts]);

  function setDraft(key: string, value: string) {
    setDrafts((prev) => ({ ...prev, [key]: value }));
    setSave((prev) => ({ ...prev, [key]: { kind: "idle" } }));
  }

  /**
   * One write at a time per row, a refused write (row-level security returns
   * no error and no rows) reported as not saved, and a thrown write reported
   * instead of leaving the row stuck.
   */
  async function runSave(
    key: string,
    write: () => PromiseLike<{
      data: unknown;
      error: { message: string } | null;
    }>,
    onSaved: () => void,
  ) {
    if (busy.current.has(key)) return;
    busy.current.add(key);
    setSave((prev) => ({ ...prev, [key]: { kind: "saving" } }));
    try {
      const { data, error } = await write();
      if (error) {
        setSave((prev) => ({
          ...prev,
          [key]: { kind: "error", message: error.message },
        }));
        return;
      }
      if (Array.isArray(data) && data.length === 0) {
        setSave((prev) => ({
          ...prev,
          [key]: { kind: "error", message: NOT_SAVED_MESSAGE },
        }));
        return;
      }
      onSaved();
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setSave((prev) => ({ ...prev, [key]: { kind: "saved" } }));
    } catch (err) {
      setSave((prev) => ({
        ...prev,
        [key]: { kind: "error", message: errorText(err) },
      }));
    } finally {
      busy.current.delete(key);
    }
  }

  async function saveType(type: DbPaintType) {
    const key = `type:${type.id}`;
    const result = validateCoverageRate(typeDrafts[type.id]);
    if (!result.ok) {
      setSave((prev) => ({
        ...prev,
        [key]: { kind: "error", message: result.error },
      }));
      return;
    }
    // The box is in m²/L, so the unit is written with the number. Saving 10
    // into a type stored "per bucket" used to keep the bucket unit, and the
    // calculator read 10 m² per bucket: 0.5 m²/L, twenty times the paint.
    await runSave(
      key,
      () =>
        supabase
          .from("paint_types")
          .update({ coverage_rate: result.rate, coverage_unit: LITRE_UNIT })
          .eq("id", type.id)
          .select("id"),
      () =>
        setTypes((prev) =>
          prev.map((t) =>
            t.id === type.id
              ? { ...t, coverage_rate: result.rate, coverage_unit: LITRE_UNIT }
              : t,
          ),
        ),
    );
  }

  async function saveQuality(quality: QualityRow) {
    const key = `quality:${quality.id}`;
    const result = validateCoverageRate(qualityDrafts[quality.id]);
    if (!result.ok) {
      setSave((prev) => ({
        ...prev,
        [key]: { kind: "error", message: result.error },
      }));
      return;
    }
    await runSave(
      key,
      () =>
        supabase
          .from("estimation_product_quality")
          .update({ coverage: result.rate, coverage_unit: LITRE_UNIT })
          .eq("id", quality.id)
          .select("id"),
      () =>
        setQualities((prev) =>
          prev.map((q) =>
            q.id === quality.id
              ? { ...q, coverage: result.rate, coverage_unit: LITRE_UNIT }
              : q,
          ),
        ),
    );
  }

  async function saveRule() {
    if (busy.current.has("rule")) return;
    // The help text says the fallback may be left blank. Blank switches an
    // existing fallback off (the calculator ignores an inactive rule) instead
    // of being refused as "Enter a number".
    if (ruleDraft.trim() === "" && rule) {
      busy.current.add("rule");
      setRuleSave({ kind: "saving" });
      try {
        const response = await supabase
          .from("estimation_calc_rules")
          .update({ is_active: false, rule_status: "inactive" })
          .eq("id", rule.id)
          .select()
          .single();
        if (response.error || !response.data) {
          setRuleSave({
            kind: "error",
            message: response.error?.message ?? NOT_SAVED_MESSAGE,
          });
          return;
        }
        setRule(response.data as EstimationCalcRule);
        setRuleSave({ kind: "saved" });
      } catch (err) {
        setRuleSave({ kind: "error", message: errorText(err) });
      } finally {
        busy.current.delete("rule");
      }
      return;
    }
    const result = validateCoverageRate(ruleDraft);
    if (!result.ok) {
      setRuleSave({ kind: "error", message: result.error });
      return;
    }
    busy.current.add("rule");
    setRuleSave({ kind: "saving" });
    try {
      const payload = {
        rule_key: RULE_KEY,
        calculator_type: RULE_CALCULATOR,
        rule_value: { value: result.rate, unit: "m2_per_liter" },
        rule_status: "active",
        is_active: true,
        description:
          "Coverage used when neither the product quality nor the paint type sets one. m² per litre per coat.",
      };
      const response = rule
        ? await supabase
            .from("estimation_calc_rules")
            .update(payload)
            .eq("id", rule.id)
            .select()
            .single()
        : await supabase
            .from("estimation_calc_rules")
            .insert(payload)
            .select()
            .single();
      if (response.error || !response.data) {
        setRuleSave({
          kind: "error",
          message: response.error?.message ?? NOT_SAVED_MESSAGE,
        });
        return;
      }
      setRule(response.data as EstimationCalcRule);
      setRuleDraft(String(result.rate));
      setRuleSave({ kind: "saved" });
    } catch (err) {
      setRuleSave({ kind: "error", message: errorText(err) });
    } finally {
      busy.current.delete("rule");
    }
  }

  // What the calculator will actually use, from the saved rule, not from
  // what is half-typed in the box.
  const savedRuleRate = coverageRuleRate(rule);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-foreground">Coverage rates</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Every paint calculator litre is worked out from these rates. The
          calculator uses the product quality first, then the paint type, then
          the fallback below. Nothing is quoted from a rate written into the
          code, so a product with no rate here is refused rather than guessed.
        </p>
      </header>

      {loadError && (
        <div
          role="alert"
          className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
        >
          <p>Coverage rates could not be loaded: {loadError}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-2"
            onClick={load}
          >
            Try again
          </Button>
        </div>
      )}

      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading coverage rates…
        </p>
      ) : loadError ? null : (
        <>
          <section className="card p-5">
            <h2 className="text-lg font-bold text-foreground">Fallback rate</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Used only when a paint type and its quality both leave coverage
              empty. Leave it blank if every product carries its own rate.
            </p>
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <label className="block">
                <span className="text-sm font-medium text-foreground">
                  Coverage (m² per litre per coat)
                </span>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="100"
                  value={ruleDraft}
                  onChange={(e) => {
                    setRuleDraft(e.target.value);
                    setRuleSave({ kind: "idle" });
                  }}
                  className="input-field mt-1 w-48"
                  placeholder="Not set"
                />
              </label>
              <Button
                type="button"
                onClick={saveRule}
                disabled={ruleSave.kind === "saving"}
              >
                {ruleSave.kind === "saving" ? "Saving…" : "Save fallback"}
              </Button>
              {ruleSave.kind === "saved" && (
                <span role="status" className="text-sm text-emerald-600">
                  Saved
                </span>
              )}
              {ruleSave.kind === "error" && (
                <span role="alert" className="text-sm text-destructive">
                  {ruleSave.message}
                </span>
              )}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {savedRuleRate !== null
                ? `${coverageSourceLabel("rule")}: ${savedRuleRate} m²/L.`
                : COVERAGE_UNCONFIGURED_MESSAGE}
            </p>
          </section>

          <section className="card p-5">
            <h2 className="text-lg font-bold text-foreground">Paint types</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The rate the legacy paint calculator quotes from. Each row saves
              on its own.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-2 pr-4">Paint type</th>
                    <th className="py-2 pr-4">Coverage</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2">Save</th>
                  </tr>
                </thead>
                <tbody>
                  {types.map((type) => {
                    const key = `type:${type.id}`;
                    const state = save[key] ?? { kind: "idle" };
                    return (
                      <tr
                        key={type.id}
                        className="border-t border-border align-top"
                      >
                        <td className="py-3 pr-4 font-medium text-foreground">
                          {type.name}
                          {!type.is_active && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              inactive
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <label
                            className="sr-only"
                            htmlFor={`coverage-${type.id}`}
                          >
                            {`Coverage for ${type.name} in square metres per litre per coat`}
                          </label>
                          <input
                            id={`coverage-${type.id}`}
                            type="number"
                            step="0.1"
                            min="1"
                            max="100"
                            value={typeDrafts[type.id] ?? ""}
                            onChange={(e) => setDraft(key, e.target.value)}
                            className="input-field w-32"
                            placeholder="Not set"
                          />
                          <span className="ml-2 text-xs text-muted-foreground">
                            m² per litre per coat
                          </span>
                          {storedNote(
                            type.coverage_rate,
                            type.coverage_unit,
                          ) && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {storedNote(
                                type.coverage_rate,
                                type.coverage_unit,
                              )}
                            </p>
                          )}
                          {state.kind === "error" && (
                            <p
                              role="alert"
                              className="mt-1 text-xs text-destructive"
                            >
                              {state.message}
                            </p>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {type.coverage_rate
                            ? isLitreUnit(type.coverage_unit)
                              ? `${type.coverage_rate} m²/L`
                              : `${type.coverage_rate} ${getCoverageUnitLabel(type.coverage_unit)}`
                            : "No rate set"}
                        </td>
                        <td className="py-3">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => saveType(type)}
                            disabled={state.kind === "saving"}
                          >
                            {state.kind === "saving"
                              ? "Saving…"
                              : state.kind === "saved"
                                ? "Saved"
                                : "Save"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                  {types.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-4 text-sm text-muted-foreground"
                      >
                        No paint types yet. Add them under Paint Types.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-lg font-bold text-foreground">
              Product quality coverage
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The rate the paint engine quotes from. A quality rate overrides
              the paint type, so this is the most specific place to set
              coverage.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-2 pr-4">Product</th>
                    <th className="py-2 pr-4">Quality</th>
                    <th className="py-2 pr-4">Coverage</th>
                    <th className="py-2">Save</th>
                  </tr>
                </thead>
                <tbody>
                  {qualities.map((quality) => {
                    const key = `quality:${quality.id}`;
                    const state = save[key] ?? { kind: "idle" };
                    return (
                      <tr
                        key={quality.id}
                        className="border-t border-border align-top"
                      >
                        <td className="py-3 pr-4 font-medium text-foreground">
                          {quality.productName}
                        </td>
                        <td className="py-3 pr-4 text-foreground">
                          {quality.name}
                        </td>
                        <td className="py-3 pr-4">
                          <label
                            className="sr-only"
                            htmlFor={`quality-coverage-${quality.id}`}
                          >
                            {`Coverage for ${quality.productName} ${quality.name} in square metres per litre per coat`}
                          </label>
                          <input
                            id={`quality-coverage-${quality.id}`}
                            type="number"
                            step="0.1"
                            min="1"
                            max="100"
                            value={qualityDrafts[quality.id] ?? ""}
                            onChange={(e) => setDraft(key, e.target.value)}
                            className="input-field w-32"
                            placeholder="Not set"
                          />
                          <span className="ml-2 text-xs text-muted-foreground">
                            m² per litre per coat
                          </span>
                          {storedNote(
                            quality.coverage,
                            quality.coverage_unit,
                          ) && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {storedNote(
                                quality.coverage,
                                quality.coverage_unit,
                              )}
                            </p>
                          )}
                          {state.kind === "error" && (
                            <p
                              role="alert"
                              className="mt-1 text-xs text-destructive"
                            >
                              {state.message}
                            </p>
                          )}
                        </td>
                        <td className="py-3">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => saveQuality(quality)}
                            disabled={state.kind === "saving"}
                          >
                            {state.kind === "saving"
                              ? "Saving…"
                              : state.kind === "saved"
                                ? "Saved"
                                : "Save"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                  {qualities.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-4 text-sm text-muted-foreground"
                      >
                        No product qualities yet. Add them under Products.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="text-lg font-bold text-foreground">
              Related coverage settings
            </h2>
            <ul className="mt-2 space-y-1 text-sm">
              <li>
                <a
                  className="text-primary underline"
                  href="/admin/surface-conditions"
                >
                  Surface conditions
                </a>{" "}
                set how much the coverage is adjusted for rough, sealed and
                absorbent surfaces.
              </li>
              <li>
                <a
                  className="text-primary underline"
                  href="/admin/engine-config"
                >
                  Engine config
                </a>{" "}
                sets pack sizes and waste for every material.
              </li>
              <li>
                The other coverage-driven libraries keep their own screens, and
                every one of them is a rate an administrator types, not a number
                in the code:{" "}
                <a className="text-primary underline" href="/admin/screeding">
                  Wall screeding
                </a>
                ,{" "}
                <a
                  className="text-primary underline"
                  href="/admin/tile-materials"
                >
                  Tile library
                </a>
                ,{" "}
                <a
                  className="text-primary underline"
                  href="/admin/pop-materials"
                >
                  POP ceiling
                </a>
                ,{" "}
                <a
                  className="text-primary underline"
                  href="/admin/tyrolene-config"
                >
                  Tyrolene
                </a>{" "}
                and{" "}
                <a
                  className="text-primary underline"
                  href="/admin/estimation-products"
                >
                  estimation products
                </a>
                .
              </li>
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

export { classNames };
