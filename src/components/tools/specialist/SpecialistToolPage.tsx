import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import CalculatorGuideBlock, {
  type CalculatorGuide,
} from "@/components/calculators/CalculatorGuideBlock";
import AdSlot from "@/components/ui/AdSlot";
import { ShareEstimateButton } from "@/components/ShareEstimateButton";
import { printQuote } from "@/lib/estimation/quote-export";
import { useLanguage } from "@/lib/i18n";
import { useMarket } from "@/lib/international/market-context";
import {
  SpecialistInputError,
  type SpecialistResult,
} from "@/lib/estimation/specialist/types";
import { downloadText, specialistBoqCsv } from "./boq-csv";
import { formatNumber, imperialOf } from "./units";

/**
 * One page layout for every specialist tool: inputs on the left (scalar groups
 * and repeatable rows), results on the right (summary, design checks, warnings,
 * the bill of quantities with the arithmetic behind each line, assumptions),
 * print and a CSV that BOQ Studio imports without mapping. The page renders
 * inside the shared ToolShell, so heading, SEO, breadcrumbs, FAQs and related
 * tools all come from the catalogue entry for the config's route.
 */

export type FieldKind = "number" | "text" | "select" | "checkbox" | "custom";

export interface FormValues {
  scalars: Record<string, string>;
  rows: Record<string, Record<string, string>[]>;
}

export interface FieldDef {
  key: string;
  label: string;
  unit?: string;
  kind?: FieldKind;
  help?: string;
  /** Hint shown in an empty input, e.g. a typical range. Never used as a value. */
  placeholder?: string;
  /**
   * A figure that must come from the visitor's own site or local data (design
   * rainfall, a percolation test). It ships blank, and while it is blank the
   * page asks for it instead of computing from a borrowed number.
   */
  siteData?: boolean;
  options?: { value: string; label: string }[];
  when?: (values: FormValues) => boolean;
  /**
   * For fields in a repeatable group: whether the field applies to this row
   * (a clay layer has no friction angle). A hidden field is neither shown nor
   * asked for as site data.
   */
  rowWhen?: (row: Record<string, string>) => boolean;
  /**
   * Renders a "custom" field: a control the plain inputs cannot express (a
   * market-dependent select, a drawing surface). The value is still a string
   * in the form state, so reset, share and compute treat it like any field.
   */
  render?: (props: CustomFieldProps) => ReactNode;
}

export interface CustomFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  values: FormValues;
}

/** Context the page passes to compute: the visitor's market. */
export interface ComputeContext {
  marketCode: string;
}

export interface GroupDef {
  key: string;
  title: string;
  description?: string;
  fields: FieldDef[];
  /** Repeatable rows, stored in values.rows[key]. */
  repeat?: {
    itemLabel: string;
    defaults: Record<string, string>;
    min?: number;
  };
  when?: (values: FormValues) => boolean;
}

export interface SpecialistToolConfig<
  R extends SpecialistResult = SpecialistResult,
> {
  route: string;
  toolName: string;
  fileSlug: string;
  defaults: FormValues;
  groups: GroupDef[];
  compute: (values: FormValues, context: ComputeContext) => R;
  disclaimer: string;
  scopeNote: string;
  /** How the numbers are worked out, shown in the method section. */
  method?: string;
  /**
   * The long-form guide: how it works, a worked example, coverage ratios and
   * the questions people ask before trusting a number. Optional so a page can
   * ship before its guide is written, and shared so the five specialist tools
   * do not each invent their own layout.
   */
  guide?: CalculatorGuide;
  renderDetail?: (result: R, values: FormValues) => ReactNode;
  /**
   * A visual shown above the results (a 3D model, a comparison chart). It
   * receives the current values, the result when the inputs compute, and a
   * setter for scalar values, so a visual can also be an editor (the roof
   * tracing surface) that needs more width than the input column offers.
   */
  renderVisual?: (
    values: FormValues,
    result: R | null,
    setScalar: (key: string, value: string) => void,
  ) => ReactNode;
}

/** Optional number: blank or unreadable gives undefined. */
export function num(v: string | undefined): number | undefined {
  if (v === undefined || v.trim() === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/** Required number: blank passes NaN so the engine names the missing field. */
export function req(v: string | undefined): number {
  const n = num(v);
  return n === undefined ? Number.NaN : n;
}

export const bool = (v: string | undefined) => v === "true";

/**
 * Labels of visible scalar fields marked siteData that are still blank, in
 * form order, including blank site-data cells of repeated rows (named by
 * row). Hidden groups and fields (their `when` is false) are skipped.
 */
export function missingSiteData(
  groups: GroupDef[],
  values: FormValues,
): string[] {
  const missing: string[] = [];
  for (const group of groups) {
    if (group.when && !group.when(values)) continue;
    if (group.repeat) {
      (values.rows[group.key] ?? []).forEach((row, index) => {
        for (const field of group.fields) {
          if (!field.siteData || (field.when && !field.when(values))) continue;
          if (field.rowWhen && !field.rowWhen(row)) continue;
          if ((row[field.key] ?? "").trim() === "") {
            missing.push(
              `${row.label || `${group.repeat!.itemLabel} ${index + 1}`}: ${field.label}`,
            );
          }
        }
      });
      continue;
    }
    for (const field of group.fields) {
      if (!field.siteData || (field.when && !field.when(values))) continue;
      if ((values.scalars[field.key] ?? "").trim() === "") {
        missing.push(field.label);
      }
    }
  }
  return missing;
}

const inputClass =
  "mt-1 h-11 w-full rounded-lg border border-border/60 bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring";
const labelClass =
  "text-xs font-semibold uppercase tracking-wide text-muted-foreground";

function Field({
  field,
  value,
  onChange,
  idPrefix,
  values,
}: {
  field: FieldDef;
  value: string;
  onChange: (v: string) => void;
  idPrefix: string;
  values: FormValues;
}) {
  const { t } = useLanguage();
  const id = `${idPrefix}-${field.key}`;
  const label = `${t(field.label)}${field.unit ? ` (${field.unit})` : ""}`;
  if (field.kind === "custom" && field.render) {
    return (
      <div className="block">
        {field.render({ id, label, value, onChange, values })}
        {field.help && (
          <span className="mt-1 block text-xs text-muted-foreground">
            {t(field.help)}
          </span>
        )}
      </div>
    );
  }
  if (field.kind === "checkbox") {
    return (
      <label
        htmlFor={id}
        className="flex items-center gap-2 text-sm text-foreground"
      >
        <input
          id={id}
          type="checkbox"
          checked={value === "true"}
          onChange={(e) => onChange(e.target.checked ? "true" : "false")}
          className="h-4 w-4"
        />
        {label}
      </label>
    );
  }
  return (
    <label htmlFor={id} className="block">
      <span className={labelClass}>{label}</span>
      {field.kind === "select" ? (
        <select
          id={id}
          className={inputClass}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {t(o.label)}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={field.kind === "text" ? "text" : "number"}
          inputMode={field.kind === "text" ? "text" : "decimal"}
          step="any"
          className={inputClass}
          value={value}
          placeholder={field.placeholder ? t(field.placeholder) : undefined}
          aria-required={field.siteData ? true : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {field.help && (
        <span className="mt-1 block text-xs text-muted-foreground">
          {t(field.help)}
        </span>
      )}
    </label>
  );
}

export default function SpecialistToolPage<R extends SpecialistResult>({
  config,
}: {
  config: SpecialistToolConfig<R>;
}) {
  const { t } = useLanguage();
  const { marketCode, preferredLengthUnit } = useMarket();
  const feet = preferredLengthUnit === "feet";
  const [values, setValues] = useState<FormValues>(config.defaults);

  const outcome = useMemo(() => {
    const awaiting = missingSiteData(config.groups, values);
    if (awaiting.length > 0) {
      return { result: null, error: null as string | null, awaiting };
    }
    try {
      return {
        result: config.compute(values, { marketCode: marketCode || "NG" }),
        error: null as string | null,
        awaiting: [] as string[],
      };
    } catch (error) {
      return {
        result: null,
        awaiting: [] as string[],
        error:
          error instanceof SpecialistInputError
            ? error.message
            : "Check the figures entered: one of them could not be read.",
      };
    }
  }, [config, values, marketCode]);

  const setScalar = (key: string, v: string) =>
    setValues((prev) => ({ ...prev, scalars: { ...prev.scalars, [key]: v } }));
  const setRow = (group: string, index: number, key: string, v: string) =>
    setValues((prev) => ({
      ...prev,
      rows: {
        ...prev.rows,
        [group]: (prev.rows[group] ?? []).map((row, i) =>
          i === index ? { ...row, [key]: v } : row,
        ),
      },
    }));
  const addRow = (group: GroupDef) =>
    setValues((prev) => ({
      ...prev,
      rows: {
        ...prev.rows,
        [group.key]: [
          ...(prev.rows[group.key] ?? []),
          {
            ...group.repeat!.defaults,
            ...(group.repeat!.defaults.label !== undefined
              ? {
                  label: `${group.repeat!.itemLabel} ${(prev.rows[group.key]?.length ?? 0) + 1}`,
                }
              : {}),
          },
        ],
      },
    }));
  const removeRow = (group: string, index: number) =>
    setValues((prev) => ({
      ...prev,
      rows: {
        ...prev.rows,
        [group]: (prev.rows[group] ?? []).filter((_, i) => i !== index),
      },
    }));

  const result = outcome.result;

  const exportPrint = () => {
    if (!result) return;
    printQuote(
      {
        title: config.toolName,
        subtitle: `Market ${marketCode} · ${result.lines.length} measured quantities`,
        metaRows: result.summary.map(
          (s) =>
            [s.label, `${formatNumber(s.value)} ${s.unit}`.trim()] as [
              string,
              string,
            ],
        ),
        lines: result.lines.map((l) => ({
          label: l.label,
          quantity: formatNumber(l.quantity),
          unit: l.unit,
          detail: l.basis,
        })),
        totals: [],
        warnings: [
          ...result.checks
            .filter((c) => !c.pass)
            .map((c) => `Check failed: ${c.label}. ${c.detail}`),
          ...result.warnings,
        ],
        steps: [
          ...result.checks.map((c) => ({
            label: `${c.pass ? "Pass" : "Fail"}: ${c.label}`,
            detail: c.detail,
          })),
          ...result.assumptions.map((a, i) => ({
            label: `Assumption ${i + 1}`,
            detail: a,
          })),
        ],
        footer: config.scopeNote,
      },
      `frelux-${config.fileSlug}.html`,
    );
  };

  const exportCsv = () => {
    if (!result) return;
    downloadText(
      specialistBoqCsv(config.toolName, result),
      `frelux-${config.fileSlug}-boq.csv`,
    );
  };

  const visibleGroups = config.groups.filter((g) => !g.when || g.when(values));

  return (
    <ToolShell
      route={config.route}
      disclaimerText={config.disclaimer}
      methodologyLink={false}
    >
      <Container className="pb-12">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <section aria-label={t("Inputs")} className="space-y-4">
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setValues(config.defaults)}
              >
                <RotateCcw className="mr-1 h-4 w-4" /> {t("Reset")}
              </Button>
            </div>
            {visibleGroups.map((group) => (
              <div
                key={group.key}
                className="rounded-2xl border border-border/60 bg-card p-5"
              >
                <h2 className="text-base font-bold text-foreground">
                  {t(group.title)}
                </h2>
                {group.description && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t(group.description)}
                  </p>
                )}
                {group.repeat ? (
                  <div className="mt-4 space-y-4">
                    {(values.rows[group.key] ?? []).map((row, index) => (
                      <fieldset
                        key={index}
                        className="rounded-xl border border-border/50 p-3"
                      >
                        <legend className="px-1 text-xs font-semibold text-foreground">
                          {row.label ||
                            `${t(group.repeat!.itemLabel)} ${index + 1}`}
                        </legend>
                        <div className="grid grid-cols-2 gap-3">
                          {group.fields
                            .filter(
                              (f) =>
                                (!f.when || f.when(values)) &&
                                (!f.rowWhen || f.rowWhen(row)),
                            )
                            .map((f) => (
                              <div
                                key={f.key}
                                className={
                                  f.kind === "text" ||
                                  f.kind === "select" ||
                                  f.kind === "custom"
                                    ? "col-span-2"
                                    : ""
                                }
                              >
                                <Field
                                  values={values}
                                  field={f}
                                  idPrefix={`${group.key}-${index}`}
                                  value={row[f.key] ?? ""}
                                  onChange={(v) =>
                                    setRow(group.key, index, f.key, v)
                                  }
                                />
                              </div>
                            ))}
                        </div>
                        {(values.rows[group.key]?.length ?? 0) >
                          (group.repeat!.min ?? 1) && (
                          <button
                            type="button"
                            onClick={() => removeRow(group.key, index)}
                            aria-label={`${t("Remove")} ${
                              row.label ||
                              `${t(group.repeat!.itemLabel)} ${index + 1}`
                            }`}
                            className="mt-2 inline-flex items-center gap-1 text-xs text-destructive"
                          >
                            <Trash2 className="h-3 w-3" /> {t("Remove")}
                          </button>
                        )}
                      </fieldset>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addRow(group)}
                    >
                      <Plus className="mr-1 h-4 w-4" /> {t("Add")}{" "}
                      {t(group.repeat.itemLabel).toLowerCase()}
                    </Button>
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {group.fields
                      .filter((f) => !f.when || f.when(values))
                      .map((f) => (
                        <div
                          key={f.key}
                          className={
                            f.kind === "select" ||
                            f.kind === "text" ||
                            f.kind === "checkbox" ||
                            f.kind === "custom"
                              ? "col-span-2"
                              : ""
                          }
                        >
                          <Field
                            values={values}
                            field={f}
                            idPrefix={group.key}
                            value={values.scalars[f.key] ?? ""}
                            onChange={(v) => setScalar(f.key, v)}
                          />
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ))}
          </section>

          <section
            aria-label={t("Results")}
            className="space-y-4"
            aria-live="polite"
          >
            {config.renderVisual?.(values, result, setScalar)}
            {outcome.awaiting.length > 0 && (
              <div
                role="status"
                data-testid="awaiting-site-data"
                className="rounded-2xl border border-border/60 bg-muted/40 p-4 text-sm text-foreground"
              >
                <p className="font-medium">
                  {t("Enter your local figures to see results:")}
                </p>
                <ul className="mt-2 list-disc pl-5">
                  {outcome.awaiting.map((label) => (
                    <li key={label}>{t(label)}</li>
                  ))}
                </ul>
                <p className="mt-2 text-muted-foreground">
                  {t(
                    "These depend on your site and your authority's data, so there is no default.",
                  )}
                </p>
              </div>
            )}
            {outcome.error && (
              <div
                role="alert"
                className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-foreground"
              >
                {t(outcome.error)}
              </div>
            )}
            {result && (
              <>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {result.summary.map((s, i) => {
                    const imp = feet ? imperialOf(s.value, s.unit) : null;
                    return (
                      <div
                        key={`${s.label}-${i}`}
                        className="rounded-xl border border-border/60 bg-card p-4"
                      >
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">
                          {t(s.label)}
                        </p>
                        <p className="mt-1 text-lg font-semibold text-foreground">
                          <span data-testid={`summary-${i}`}>
                            {formatNumber(s.value)}
                          </span>{" "}
                          <span className="text-sm font-normal text-muted-foreground">
                            {s.unit}
                          </span>
                        </p>
                        {imp && (
                          <p className="text-xs text-muted-foreground">
                            ≈ {formatNumber(imp.value)} {imp.unit}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {result.checks.length > 0 && (
                  <div className="rounded-2xl border border-border/60 bg-card p-5">
                    <h2 className="text-base font-bold text-foreground">
                      {t("Design checks")}
                    </h2>
                    <ul className="mt-3 space-y-2">
                      {result.checks.map((c, i) => (
                        <li key={i} className="flex gap-2 text-sm">
                          {c.pass ? (
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                              aria-label={t("Pass")}
                            />
                          ) : (
                            <XCircle
                              className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                              aria-label={t("Fail")}
                            />
                          )}
                          <span>
                            <strong>{t(c.label)}</strong>: {c.detail}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.warnings.length > 0 && (
                  <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5">
                    <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />{" "}
                      {t("Read before you order")}
                    </h2>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground">
                      {result.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {config.renderDetail?.(result, values)}

                <div className="rounded-2xl border border-border/60 bg-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-foreground">
                      {t("Bill of quantities")}
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={exportPrint}
                      >
                        <FileText className="mr-1 h-4 w-4" /> {t("Print / PDF")}
                      </Button>
                      <Button type="button" size="sm" onClick={exportCsv}>
                        <Download className="mr-1 h-4 w-4" />{" "}
                        {t("CSV for BOQ Studio")}
                      </Button>
                      <ShareEstimateButton
                        compact
                        estimate={{
                          kind: config.toolName,
                          summaryLines: result.summary.map((x) => ({
                            label: x.label,
                            value: `${formatNumber(x.value)} ${x.unit}`.trim(),
                          })),
                          lineItems: result.lines.map((l) => ({
                            section: l.category,
                            description: l.label,
                            quantity:
                              `${formatNumber(l.quantity)} ${l.unit}`.trim(),
                          })),
                          totals: [],
                          notes: [
                            ...result.checks
                              .filter((c) => !c.pass)
                              .map(
                                (c) => `Check failed: ${c.label}. ${c.detail}`,
                              ),
                            ...result.warnings,
                          ],
                          link: config.route,
                          generatedAt: new Date().toISOString(),
                        }}
                      />
                    </div>
                  </div>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-border/60 text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="py-2 pr-3">{t("Item")}</th>
                          <th className="py-2 pr-3 text-right">
                            {t("Quantity")}
                          </th>
                          <th className="py-2 pr-3">{t("Unit")}</th>
                          <th className="py-2">{t("How it was worked out")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.lines.map((l) => (
                          <tr
                            key={l.key}
                            className="border-b border-border/30 align-top"
                          >
                            <td className="py-2 pr-3 font-medium text-foreground">
                              {l.label}
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums">
                              {formatNumber(l.quantity)}
                            </td>
                            <td className="py-2 pr-3">{l.unit}</td>
                            <td className="py-2 text-xs text-muted-foreground">
                              {l.basis}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {t("Import the CSV in")}{" "}
                    <Link to="/boq-studio" className="underline">
                      BOQ Studio
                    </Link>{" "}
                    {t(
                      "to price these lines from the Material Price Book or a supplier quote, beside the rest of the project.",
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-border/60 bg-card p-5">
                  <h2 className="text-base font-bold text-foreground">
                    {t("Assumptions")}
                  </h2>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {result.assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-muted-foreground">
                    {config.scopeNote}
                  </p>
                </div>

                <HowCalculatedSection
                  methodologyText={config.method ?? config.scopeNote}
                  assumptions={result.assumptions}
                />

                <AdSlot slotKey="calculator_native" className="mt-8" />

                {config.guide ? (
                  <CalculatorGuideBlock guide={config.guide} />
                ) : null}
              </>
            )}
          </section>
        </div>
      </Container>
    </ToolShell>
  );
}
