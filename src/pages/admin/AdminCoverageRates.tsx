/**
 * Coverage rates, in one place.
 *
 * Every litre a paint calculator quotes comes from a coverage rate, and until
 * now those rates lived in three places and, where none was set, in the source
 * code. This screen is the one place an administrator sets them, and the
 * calculator obeys what is set here: quality, then paint type, then the
 * fallback rule. Nothing is quoted from a number in the code.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/shadcn/button";
import { classNames } from "@/lib/utils";
import {
  coverageSourceLabel,
  validateCoverageRate,
  COVERAGE_UNCONFIGURED_MESSAGE,
} from "@/lib/estimation/paint-coverage";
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

type SaveState = { kind: "idle" } | { kind: "saved" } | { kind: "error"; message: string };

function unitLabel(unit: string | null | undefined) {
  return unit === "m2_per_bucket" ? "m² per bucket" : "m² per litre per coat";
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

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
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
    const ruleValue = found?.rule_value as Record<string, unknown> | undefined;
    const numeric =
      ruleValue && typeof ruleValue === "object"
        ? (ruleValue.value ?? ruleValue.m2_per_litre ?? ruleValue.coverage_rate)
        : undefined;
    setRuleDraft(numeric === undefined || numeric === null ? "" : String(numeric));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const typeDrafts = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of types) {
      map[t.id] = drafts[`type:${t.id}`] ?? String(t.coverage_rate ?? "");
    }
    return map;
  }, [types, drafts]);

  const qualityDrafts = useMemo(() => {
    const map: Record<string, string> = {};
    for (const q of qualities) {
      map[q.id] = drafts[`quality:${q.id}`] ?? String(q.coverage ?? "");
    }
    return map;
  }, [qualities, drafts]);

  function setDraft(key: string, value: string) {
    setDrafts((prev) => ({ ...prev, [key]: value }));
    setSave((prev) => ({ ...prev, [key]: { kind: "idle" } }));
  }

  async function saveType(type: DbPaintType) {
    const key = `type:${type.id}`;
    const result = validateCoverageRate(typeDrafts[type.id]);
    if (!result.ok) {
      setSave((prev) => ({ ...prev, [key]: { kind: "error", message: result.error } }));
      return;
    }
    const { error } = await supabase
      .from("paint_types")
      .update({ coverage_rate: result.rate })
      .eq("id", type.id);
    if (error) {
      setSave((prev) => ({ ...prev, [key]: { kind: "error", message: error.message } }));
      return;
    }
    setTypes((prev) =>
      prev.map((t) => (t.id === type.id ? { ...t, coverage_rate: result.rate } : t)),
    );
    setSave((prev) => ({ ...prev, [key]: { kind: "saved" } }));
  }

  async function saveQuality(quality: QualityRow) {
    const key = `quality:${quality.id}`;
    const result = validateCoverageRate(qualityDrafts[quality.id]);
    if (!result.ok) {
      setSave((prev) => ({ ...prev, [key]: { kind: "error", message: result.error } }));
      return;
    }
    const { error } = await supabase
      .from("estimation_product_quality")
      .update({ coverage: result.rate, coverage_unit: "m2_per_liter" })
      .eq("id", quality.id);
    if (error) {
      setSave((prev) => ({ ...prev, [key]: { kind: "error", message: error.message } }));
      return;
    }
    setQualities((prev) =>
      prev.map((q) =>
        q.id === quality.id
          ? { ...q, coverage: result.rate, coverage_unit: "m2_per_liter" }
          : q,
      ),
    );
    setSave((prev) => ({ ...prev, [key]: { kind: "saved" } }));
  }

  async function saveRule() {
    const result = validateCoverageRate(ruleDraft);
    if (!result.ok) {
      setRuleSave({ kind: "error", message: result.error });
      return;
    }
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
    if (response.error) {
      setRuleSave({ kind: "error", message: response.error.message });
      return;
    }
    setRule((response.data ?? null) as EstimationCalcRule | null);
    setRuleSave({ kind: "saved" });
  }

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
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {loadError}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading coverage rates…</p>
      ) : (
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
              <Button type="button" onClick={saveRule}>
                Save fallback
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
              {rule
                ? `${coverageSourceLabel("rule")}: ${ruleDraft || "not set"} m²/L.`
                : COVERAGE_UNCONFIGURED_MESSAGE}
            </p>
          </section>

          <section className="card p-5">
            <h2 className="text-lg font-bold text-foreground">Paint types</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The rate the legacy paint calculator quotes from. Each row saves on
              its own.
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
                      <tr key={type.id} className="border-t border-border align-top">
                        <td className="py-3 pr-4 font-medium text-foreground">
                          {type.name}
                          {!type.is_active && (
                            <span className="ml-2 text-xs text-muted-foreground">
                              inactive
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <label className="sr-only" htmlFor={`coverage-${type.id}`}>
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
                            {unitLabel(type.coverage_unit)}
                          </span>
                          {state.kind === "error" && (
                            <p role="alert" className="mt-1 text-xs text-destructive">
                              {state.message}
                            </p>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {type.coverage_rate
                            ? `${type.coverage_rate} m²/L`
                            : "No rate set"}
                        </td>
                        <td className="py-3">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => saveType(type)}
                          >
                            {state.kind === "saved" ? "Saved" : "Save"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                  {types.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-sm text-muted-foreground">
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
              The rate the paint engine quotes from. A quality rate overrides the
              paint type, so this is the most specific place to set coverage.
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
                      <tr key={quality.id} className="border-t border-border align-top">
                        <td className="py-3 pr-4 font-medium text-foreground">
                          {quality.productName}
                        </td>
                        <td className="py-3 pr-4 text-foreground">{quality.name}</td>
                        <td className="py-3 pr-4">
                          <label className="sr-only" htmlFor={`quality-coverage-${quality.id}`}>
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
                            {unitLabel(quality.coverage_unit)}
                          </span>
                          {state.kind === "error" && (
                            <p role="alert" className="mt-1 text-xs text-destructive">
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
                          >
                            {state.kind === "saved" ? "Saved" : "Save"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                  {qualities.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-sm text-muted-foreground">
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
                <a className="text-primary underline" href="/admin/surface-conditions">
                  Surface conditions
                </a>{" "}
                set how much the coverage is adjusted for rough, sealed and
                absorbent surfaces.
              </li>
              <li>
                <a className="text-primary underline" href="/admin/engine-config">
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
                <a className="text-primary underline" href="/admin/tile-materials">
                  Tile library
                </a>
                ,{" "}
                <a className="text-primary underline" href="/admin/pop-materials">
                  POP ceiling
                </a>
                ,{" "}
                <a className="text-primary underline" href="/admin/tyrolene-config">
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
