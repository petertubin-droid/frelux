import { downloadCsv } from "@/lib/export-utils";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Trash2, Pencil, X, Check, Download } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  AdminHeader,
  AdminCard,
  AdminButton,
  AdminField,
  StateMessage,
  Toggle,
  AdminInput,
  AdminIconButton,
  AdminSelect,
} from "@/components/admin/AdminUi";
import { classNames } from "@/lib/utils";
import type {
  DbPopMaterial,
  PopWorkflowType,
  PopMaterialCategory,
  PopQuantityBasis,
} from "@/types/database";
import { useLanguage } from "@/lib/i18n";
import { formatByCode } from "@/lib/international/currency-format";
import { getCountryCurrency } from "@/lib/international/countries";

type Status = "loading" | "ready" | "error";

function getPopCurrency(m: { workflow?: string; market?: string }): string {
  if (m.workflow === "international" && m.market) {
    return getCountryCurrency(m.market) ?? "USD";
  }
  return m.workflow === "international" ? "USD" : "NGN";
}

/** Rows written before the market column existed are Nigerian. */
export function popRowMarket(row: { market?: string | null }): string {
  return (row.market || "NG").trim().toUpperCase() || "NG";
}

/** NG first (the reference system), then the rest alphabetically. */
function popMarketList(rows: DbPopMaterial[]): string[] {
  const set = new Set(rows.map(popRowMarket));
  set.add("NG");
  return [...set].sort((a, b) =>
    a === "NG" ? -1 : b === "NG" ? 1 : a.localeCompare(b),
  );
}

function errorText(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) {
    const m = (err as { message?: unknown }).message;
    if (typeof m === "string" && m) return m;
  }
  return "Check your connection and try again.";
}

const categories: PopMaterialCategory[] = [
  "primary",
  "finishing",
  "decorative",
  "framework",
  "ceiling_boards",
  "fasteners",
  "equipment",
  "labour",
];
const workflows: PopWorkflowType[] = ["nigeria", "international"];

/** The editor keeps numbers as typed so a blank box is not read as 0. */
export interface PopMaterialForm {
  workflow: PopWorkflowType;
  market: string;
  category: PopMaterialCategory;
  name: string;
  unit: string;
  coverage_rate: string;
  coverage_unit: string;
  quantity_basis: PopQuantityBasis;
  per_worker_rate: string;
  split_unit_price: string;
  per_day_rate: string;
  package_size: string;
  package_unit: string;
  unit_price: string;
  labour_rate_per_sqm: string;
  is_optional: boolean;
  is_active: boolean;
  sort_order: string;
}

/** "1,250" → 1250; blank → null; anything else unreadable → NaN. */
function readNum(raw: string): number | null {
  const s = String(raw ?? "").replace(/,/g, "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Turns the editor form into a row, or names the first problem. Nothing is
 * clamped: a 0 coverage used to become 0.1 m² (a quote for 100× the bags)
 * and a blank package size became 1, both saved without a word.
 */
export function popMaterialFromForm(
  form: PopMaterialForm,
): { ok: true; row: Partial<DbPopMaterial> } | { ok: false; problem: string } {
  const fail = (problem: string) => ({ ok: false as const, problem });
  const name = form.name.trim();
  if (!name) return fail("Name: enter a name.");
  const basis = form.quantity_basis ?? "area";

  const positive = (label: string, raw: string) => {
    const n = readNum(raw);
    if (n === null || Number.isNaN(n)) return { problem: `${label}: enter a number.` };
    if (n <= 0) return { problem: `${label}: enter a number above 0.` };
    return { value: n };
  };
  const nonNegative = (label: string, raw: string, blank: number | null) => {
    const n = readNum(raw);
    if (n === null) return { value: blank };
    if (Number.isNaN(n)) return { problem: `${label}: enter a number.` };
    if (n < 0) return { problem: `${label}: cannot be negative.` };
    return { value: n };
  };

  const row: Partial<DbPopMaterial> = {
    workflow: form.workflow,
    market: form.market,
    category: form.category,
    name,
    unit: form.unit.trim(),
    coverage_unit: form.coverage_unit.trim(),
    quantity_basis: basis,
    package_unit: form.package_unit.trim(),
    is_optional: form.is_optional,
    is_active: form.is_active,
  };

  if (basis === "area") {
    const c = positive("Coverage rate", form.coverage_rate);
    if ("problem" in c) return fail(c.problem!);
    row.coverage_rate = c.value;
    row.per_worker_rate = null;
    row.per_day_rate = null;
  } else if (basis === "per_worker") {
    const w = positive("Units per worker", form.per_worker_rate);
    if ("problem" in w) return fail(w.problem!);
    const half = nonNegative("Half-unit price", form.split_unit_price, null);
    if ("problem" in half) return fail(half.problem!);
    row.coverage_rate = 0;
    row.per_worker_rate = w.value;
    row.split_unit_price = half.value;
    row.per_day_rate = null;
  } else {
    const d = positive("Hire units per day", form.per_day_rate);
    if ("problem" in d) return fail(d.problem!);
    row.coverage_rate = 0;
    row.per_day_rate = d.value;
    row.per_worker_rate = null;
  }

  const pack = positive("Package size", form.package_size);
  if ("problem" in pack) return fail(pack.problem!);
  row.package_size = pack.value;

  const priceLabel = basis === "per_day" ? "Day rate" : "Unit price";
  const priceN = readNum(form.unit_price);
  if (priceN === null || Number.isNaN(priceN))
    return fail(`${priceLabel}: enter a number.`);
  if (priceN < 0) return fail(`${priceLabel}: cannot be negative.`);
  row.unit_price = priceN;

  const labour = nonNegative("Labour rate", form.labour_rate_per_sqm, 0);
  if ("problem" in labour) return fail(labour.problem!);
  row.labour_rate_per_sqm = labour.value ?? 0;

  const sortN = readNum(form.sort_order);
  if (sortN !== null && (Number.isNaN(sortN) || !Number.isInteger(sortN)))
    return fail("Sort order: enter a whole number.");
  row.sort_order = sortN ?? 0;

  return { ok: true, row };
}

export default function AdminPopMaterials() {
  const { t } = useLanguage();
  const [materials, setMaterials] = useState<DbPopMaterial[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState("");
  const [filterWf, setFilterWf] = useState<PopWorkflowType>("nigeria");
  const [market, setMarket] = useState("NG");
  const [editing, setEditing] = useState<DbPopMaterial | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const busyRows = useRef(new Set<string>());
  const [busyIds, setBusyIds] = useState<string[]>([]);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setStatus("loading");
    try {
      const { data, error } = await supabase
        .from("pop_materials")
        .select("*")
        .order("workflow")
        .order("category")
        .order("sort_order");
      if (error) {
        setError(errorText(error));
        setStatus("error");
        return;
      }
      setMaterials((data ?? []) as DbPopMaterial[]);
      setStatus("ready");
    } catch (err) {
      setError(errorText(err));
      setStatus("error");
    }
  }

  function markBusy(id: string, busy: boolean) {
    if (busy) busyRows.current.add(id);
    else busyRows.current.delete(id);
    setBusyIds([...busyRows.current]);
  }

  async function handleSave(form: PopMaterialForm) {
    if (savingRef.current) return;
    const parsed = popMaterialFromForm(form);
    setNotice(null);
    if (!parsed.ok) {
      setSaveError(`${parsed.problem} Nothing was saved.`);
      return;
    }
    const row: Partial<DbPopMaterial> = {
      ...parsed.row,
      currency: getPopCurrency({ workflow: form.workflow, market: form.market }),
    };
    setSaveError(null);
    savingRef.current = true;
    setSaving(true);
    try {
      const { data, error } = editing
        ? await supabase
            .from("pop_materials")
            .update({ ...row, updated_at: new Date().toISOString() })
            .eq("id", editing.id)
            .select("id")
        : await supabase.from("pop_materials").insert(row).select("id");
      if (error) {
        setSaveError(`${row.name} was not saved: ${errorText(error)}`);
        return;
      }
      if (!data || (Array.isArray(data) && data.length === 0)) {
        // Row-level security refuses an update without an error: no row
        // comes back. Saying "saved" here would be untrue.
        setSaveError(
          `${row.name} was not saved. Your account may not be allowed to change POP materials.`,
        );
        return;
      }
      setShowEditor(false);
      setEditing(null);
      // Show the list the row now lives in, or it seems to vanish.
      setFilterWf(form.workflow);
      setMarket(form.market);
      setNotice(`Saved ${row.name} (${form.market}, ${form.workflow}).`);
      load();
    } catch (err) {
      setSaveError(`${row.name} was not saved: ${errorText(err)}`);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function handleDelete(mat: DbPopMaterial) {
    if (busyRows.current.has(mat.id)) return;
    if (!confirm(`Delete ${mat.name}?`)) return;
    setSaveError(null);
    setNotice(null);
    markBusy(mat.id, true);
    try {
      const { data, error } = await supabase
        .from("pop_materials")
        .delete()
        .eq("id", mat.id)
        .select("id");
      if (error) {
        setSaveError(`${mat.name} was not deleted: ${errorText(error)}`);
        return;
      }
      if (!data || (Array.isArray(data) && data.length === 0)) {
        setSaveError(
          `${mat.name} was not deleted. Your account may not be allowed to change POP materials.`,
        );
        return;
      }
      setMaterials((prev) => prev.filter((m) => m.id !== mat.id));
      setNotice(`Deleted ${mat.name}.`);
    } catch (err) {
      setSaveError(`${mat.name} was not deleted: ${errorText(err)}`);
    } finally {
      markBusy(mat.id, false);
    }
  }

  async function handleToggleActive(mat: DbPopMaterial) {
    if (busyRows.current.has(mat.id)) return;
    const next = !mat.is_active;
    setSaveError(null);
    setNotice(null);
    markBusy(mat.id, true);
    try {
      const { data, error } = await supabase
        .from("pop_materials")
        .update({ is_active: next })
        .eq("id", mat.id)
        .select("id");
      if (error || !data || (Array.isArray(data) && data.length === 0)) {
        setSaveError(
          `${mat.name} is still ${mat.is_active ? "on" : "off"}: ${
            error ? errorText(error) : "the change was not saved."
          }`,
        );
        return;
      }
      setMaterials((prev) =>
        prev.map((m) => (m.id === mat.id ? { ...m, is_active: next } : m)),
      );
    } catch (err) {
      setSaveError(
        `${mat.name} is still ${mat.is_active ? "on" : "off"}: ${errorText(err)}`,
      );
    } finally {
      markBusy(mat.id, false);
    }
  }

  function handleExport() {
    const columns = [
      { header: "market", key: "market" },
      { header: "workflow", key: "workflow" },
      { header: "category", key: "category" },
      { header: "name", key: "name" },
      { header: "unit", key: "unit" },
      { header: "quantity_basis", key: "quantity_basis" },
      { header: "coverage_rate", key: "coverage_rate" },
      { header: "coverage_unit", key: "coverage_unit" },
      { header: "per_worker_rate", key: "per_worker_rate" },
      { header: "split_unit_price", key: "split_unit_price" },
      { header: "per_day_rate", key: "per_day_rate" },
      { header: "package_size", key: "package_size" },
      { header: "package_unit", key: "package_unit" },
      { header: "unit_price", key: "unit_price" },
      { header: "currency", key: "currency" },
      { header: "labour_rate_per_sqm", key: "labour_rate_per_sqm" },
      { header: "is_optional", key: "is_optional" },
      { header: "is_active", key: "is_active" },
      { header: "sort_order", key: "sort_order" },
    ];
    downloadCsv(
      "pop_materials",
      materials as unknown as Record<string, unknown>[],
      columns,
    );
  }

  const markets = useMemo(() => popMarketList(materials), [materials]);
  const filtered = materials.filter(
    (m) => m.workflow === filterWf && popRowMarket(m) === market,
  );

  if (status === "loading")
    return (
      <>
        <AdminHeader
          title={t("POP Materials")}
          subtitle={t("Manage POP ceiling material library and pricing.")}
        />
        <StateMessage
          type="loading"
          title={t("Loading…")}
          message="Fetching materials."
        />
      </>
    );
  if (status === "error")
    return (
      <>
        <AdminHeader
          title={t("POP Materials")}
          subtitle={t("Manage POP ceiling material library and pricing.")}
        />
        <div role="alert">
          <StateMessage
            type="error"
            title={t("Could not load POP materials")}
            message={error}
            action={
              <AdminButton onClick={() => load()}>{t("Try again")}</AdminButton>
            }
          />
        </div>
      </>
    );

  return (
    <>
      <AdminHeader
        title={t("POP Materials")}
        subtitle={t("Manage POP ceiling material library and pricing.")}
        action={
          <div className="flex gap-2">
            <AdminButton onClick={handleExport}>
              <Download aria-hidden="true" className="h-4 w-4" /> {t("Export")}
            </AdminButton>
            <AdminButton
              onClick={() => {
                setEditing(null);
                setSaveError(null);
                setNotice(null);
                setShowEditor(true);
              }}
            >
              <Plus aria-hidden="true" className="h-4 w-4" />{" "}
              {t("Add Material")}
            </AdminButton>
          </div>
        }
      />
      {saveError && (
        <div
          className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400"
          role="alert"
        >
          {saveError}
        </div>
      )}
      {notice && (
        <div
          className="mb-4 rounded-lg border border-accent-green/30 bg-accent-green/10 p-3 text-sm text-accent-green"
          role="status"
        >
          {notice}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
          {t("Market")}
          <AdminSelect
            aria-label="Market"
            value={market}
            onChange={(e) => setMarket(e.target.value)}
            disabled={showEditor}
          >
            {markets.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </AdminSelect>
        </label>
        <div
          className="inline-flex rounded-lg border border-border bg-card dark:border-white/5 dark:bg-card p-1"
          role="group"
          aria-label="Workflow"
        >
          {workflows.map((wf) => (
            <AdminButton
              key={wf}
              type="button"
              aria-pressed={filterWf === wf}
              disabled={showEditor}
              onClick={() => setFilterWf(wf)}
              className={classNames(
                "rounded-md px-4 py-2 text-sm font-semibold capitalize transition-all",
                filterWf === wf
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-brand-purple",
              )}
            >
              {wf}
            </AdminButton>
          ))}
        </div>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        Each market has its own ceiling system. You are viewing the rows used
        for visitors in {market}.
      </p>

      {!showEditor && (
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <StateMessage
              type="empty"
              title={t("No materials")}
              message={`No ${filterWf} materials for ${market} yet. Add materials for this market and workflow.`}
            />
          ) : (
            categories.map((cat) => {
              const catItems = filtered.filter((m) => m.category === cat);
              if (catItems.length === 0) return null;
              return (
                <div key={cat}>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
                    {cat.replace(/_/g, " ")}
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {catItems.map((mat) => {
                      const busy = busyIds.includes(mat.id);
                      return (
                        <div
                          key={mat.id}
                          className="card p-3"
                          role="group"
                          aria-label={mat.name}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate text-xs font-bold text-foreground dark:text-primary-foreground">
                                  {mat.name}
                                </p>
                                {mat.is_optional && (
                                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
                                    {t("Opt")}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-muted-foreground dark:text-muted-foreground">
                                {mat.quantity_basis === "per_day" ? (
                                  <>
                                    {mat.per_day_rate ?? 0} {mat.package_unit}{" "}
                                    per day ·{" "}
                                    {formatByCode(mat.unit_price, getPopCurrency(mat))}{" "}
                                    a day
                                  </>
                                ) : mat.quantity_basis === "per_worker" ? (
                                  <>
                                    {mat.per_worker_rate ?? 0} {mat.package_unit}{" "}
                                    per worker ·{" "}
                                    {formatByCode(mat.unit_price, getPopCurrency(mat))}
                                    {mat.split_unit_price
                                      ? ` (half ${formatByCode(mat.split_unit_price, getPopCurrency(mat))})`
                                      : ""}
                                  </>
                                ) : (
                                  <>
                                    {mat.coverage_rate} {mat.coverage_unit} ·{" "}
                                    {mat.package_size}
                                    {mat.package_unit} ·{" "}
                                    {formatByCode(mat.unit_price, getPopCurrency(mat))}
                                  </>
                                )}
                              </p>
                            </div>
                            <span
                              className={classNames(
                                "rounded-full px-1.5 py-0.5 text-xs font-semibold",
                                mat.is_active
                                  ? "bg-accent-green/15 text-accent-green"
                                  : "bg-muted text-muted-foreground",
                              )}
                            >
                              {mat.is_active ? "On" : "Off"}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2 dark:border-white/5">
                            <Toggle
                              srLabel={`Active: ${mat.name}`}
                              checked={mat.is_active}
                              disabled={busy}
                              onChange={() => handleToggleActive(mat)}
                            />
                            <div className="flex items-center gap-0.5">
                              <AdminIconButton
                                aria-label={`Edit ${mat.name}`}
                                variant="ghost"
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setEditing(mat);
                                  setSaveError(null);
                                  setNotice(null);
                                  setShowEditor(true);
                                }}
                              >
                                <Pencil className="h-3 w-3" />
                              </AdminIconButton>
                              <AdminIconButton
                                aria-label={`Delete ${mat.name}`}
                                variant="danger"
                                type="button"
                                disabled={busy}
                                onClick={() => handleDelete(mat)}
                              >
                                <Trash2 aria-hidden="true" className="h-3 w-3" />
                              </AdminIconButton>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {showEditor && (
        <MaterialEditor
          material={editing}
          defaultWorkflow={filterWf}
          defaultMarket={market}
          saving={saving}
          onSave={handleSave}
          onCancel={() => {
            setShowEditor(false);
            setEditing(null);
            setSaveError(null);
          }}
        />
      )}
    </>
  );
}

function MaterialEditor({
  material,
  defaultWorkflow,
  defaultMarket,
  saving,
  onSave,
  onCancel,
}: {
  material: DbPopMaterial | null;
  defaultWorkflow: PopWorkflowType;
  defaultMarket: string;
  saving: boolean;
  onSave: (data: PopMaterialForm) => void;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  const num = (v: number | null | undefined, blank = "") =>
    v === null || v === undefined ? blank : String(v);
  const [form, setForm] = useState<PopMaterialForm>({
    workflow: material?.workflow ?? defaultWorkflow,
    market: material ? popRowMarket(material) : defaultMarket,
    category: material?.category ?? "primary",
    name: material?.name ?? "",
    unit: material?.unit ?? "bag",
    coverage_rate: num(material?.coverage_rate, "1"),
    coverage_unit: material?.coverage_unit ?? "m²",
    quantity_basis: (material?.quantity_basis ?? "area") as PopQuantityBasis,
    per_worker_rate: num(material?.per_worker_rate),
    split_unit_price: num(material?.split_unit_price),
    per_day_rate: num(material?.per_day_rate),
    package_size: num(material?.package_size, "1"),
    package_unit: material?.package_unit ?? "unit",
    unit_price: num(material?.unit_price),
    labour_rate_per_sqm: num(material?.labour_rate_per_sqm, "0"),
    is_optional: material?.is_optional ?? false,
    is_active: material?.is_active ?? true,
    sort_order: num(material?.sort_order, "0"),
  });
  const currency = getPopCurrency(form);

  return (
    <AdminCard className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground dark:text-muted-foreground">
          {material ? "Edit Material" : "New Material"} · {form.market}
        </h2>
        <AdminIconButton
          variant="ghost"
          type="button"
          onClick={onCancel}
          aria-label="Close"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </AdminIconButton>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Name">
          <AdminInput
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </AdminField>
        <AdminField label="Workflow">
          <AdminSelect
            value={form.workflow}
            onChange={(e) =>
              setForm({ ...form, workflow: e.target.value as PopWorkflowType })
            }
          >
            {workflows.map((w) => (
              <option key={w} value={w} className="capitalize">
                {w}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
        <AdminField label="Category">
          <AdminSelect
            value={form.category}
            onChange={(e) =>
              setForm({
                ...form,
                category: e.target.value as PopMaterialCategory,
              })
            }
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c.replace(/_/g, " ")}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
        <AdminField label="Unit">
          <AdminInput
            value={form.unit}
            onChange={(e) => setForm({ ...form, unit: e.target.value })}
          />
        </AdminField>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <AdminField
          label="Quantity basis"
          hint={
            form.quantity_basis === "per_day"
              ? "Days on site × hire units, at the day rate"
              : form.quantity_basis === "per_worker"
                ? "Workers × units per worker"
                : "Ceiling area ÷ coverage rate"
          }
        >
          <AdminSelect
            value={form.quantity_basis ?? "area"}
            onChange={(e) => {
              const basis = e.target.value as PopQuantityBasis;
              setForm({
                ...form,
                quantity_basis: basis,
                // A hire line reads as days, so default the unit with it.
                package_unit:
                  basis === "per_day" && !form.package_unit.trim()
                    ? "day"
                    : form.package_unit,
              });
            }}
          >
            <option value="area">Area</option>
            <option value="per_worker">Per worker</option>
            <option value="per_day">Per day (hire)</option>
          </AdminSelect>
        </AdminField>
        {form.quantity_basis === "per_day" ? (
          <AdminField
            label="Hire units per day"
            hint="One tower, one mixer. Price below is the day rate."
          >
            <AdminInput
              type="text"
              inputMode="decimal"
              value={form.per_day_rate}
              onChange={(e) =>
                setForm({ ...form, per_day_rate: e.target.value })
              }
            />
          </AdminField>
        ) : form.quantity_basis === "per_worker" ? (
          <>
            <AdminField
              label="Units per worker"
              hint="Boards or sheets each worker needs, e.g. 0.5"
            >
              <AdminInput
                type="text"
                inputMode="decimal"
                value={form.per_worker_rate}
                onChange={(e) =>
                  setForm({ ...form, per_worker_rate: e.target.value })
                }
              />
            </AdminField>
            <AdminField
              label={`Half-unit price (${currency})`}
              hint="Price of a cut half when the count is not whole. Blank charges whole units."
            >
              <AdminInput
                type="text"
            inputMode="decimal"
                value={form.split_unit_price}
                onChange={(e) =>
                  setForm({ ...form, split_unit_price: e.target.value })
                }
              />
            </AdminField>
          </>
        ) : (
          <AdminField label="Coverage Rate">
            <AdminInput
              type="text"
              inputMode="decimal"
              value={form.coverage_rate}
              onChange={(e) =>
                setForm({ ...form, coverage_rate: e.target.value })
              }
            />
          </AdminField>
        )}
        <AdminField label="Coverage Unit">
          <AdminInput
            value={form.coverage_unit}
            onChange={(e) =>
              setForm({ ...form, coverage_unit: e.target.value })
            }
          />
        </AdminField>
        <AdminField label="Package Size">
          <AdminInput
            type="text"
            inputMode="decimal"
            step="0.1"
            value={form.package_size}
            onChange={(e) =>
              setForm({ ...form, package_size: e.target.value })
            }
          />
        </AdminField>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <AdminField label="Package Unit">
          <AdminInput
            value={form.package_unit}
            onChange={(e) => setForm({ ...form, package_unit: e.target.value })}
          />
        </AdminField>
        <AdminField
          label={`${form.quantity_basis === "per_day" ? "Day rate" : "Unit Price"} (${currency})`}
        >
          <AdminInput
            type="text"
            inputMode="decimal"
            value={form.unit_price}
            onChange={(e) =>
              setForm({ ...form, unit_price: e.target.value })
            }
          />
        </AdminField>
        <AdminField label={`Labour Rate/m² (${currency})`}>
          <AdminInput
            type="text"
            inputMode="decimal"
            value={form.labour_rate_per_sqm}
            onChange={(e) =>
              setForm({ ...form, labour_rate_per_sqm: e.target.value })
            }
          />
        </AdminField>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <AdminField label="Sort Order">
          <AdminInput
            type="text"
            inputMode="decimal"
            value={form.sort_order}
            onChange={(e) =>
              setForm({ ...form, sort_order: e.target.value })
            }
          />
        </AdminField>
        <label className="flex items-center gap-2 pt-6 text-sm text-muted-foreground">
          <AdminInput
            type="checkbox"
            checked={form.is_optional}
            onChange={(e) =>
              setForm({ ...form, is_optional: e.target.checked })
            }
            className="h-4 w-4 rounded border-border text-brand-purple"
          />{" "}
          {t("Optional")}
        </label>
        <label className="flex items-center gap-2 pt-6 text-sm text-muted-foreground">
          <AdminInput
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            className="h-4 w-4 rounded border-border text-brand-purple"
          />{" "}
          {t("Active")}
        </label>
      </div>

      <div className="flex justify-end gap-3">
        <AdminButton onClick={onCancel}>{t("Cancel")}</AdminButton>
        <AdminButton
          onClick={() => onSave(form)}
          disabled={!form.name.trim() || saving}
        >
          <Check aria-hidden="true" className="h-4 w-4" />{" "}
          {saving ? t("Saving…") : t("Save")}
        </AdminButton>
      </div>
    </AdminCard>
  );
}
