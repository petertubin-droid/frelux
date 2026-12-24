/**
 * Admin pane: Conversational Language Packs (Engine 3)
 *
 * Full CRUD over conversational_language_packs - the keyword
 * packs powering language detection and parameter extraction for
 * the WhatsApp-native estimator. Every pack needs a source
 * reference (phrase book / verified chat sample); nothing is
 * guessed. Also shows the recent parse log so admins can see
 * what customers actually ask and which packs need coverage.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { LANGUAGES } from "@/lib/i18n";
import {
  fetchConversationalPacks,
  createConversationalPack,
  updateConversationalPack,
  deleteConversationalPack,
  fetchConversationalParseLog,
  type ConversationalLanguagePackRow,
  type ConversationalParseLogRow,
} from "@/lib/estimation/queries";
import { getSafeError } from "@/lib/safeError";
import { useLanguage } from "@/lib/i18n";
import {
  AdminHeader,
  AdminButton,
  AdminField,
  StateMessage,
  AdminIconButton,
  AdminInput,
} from "@/components/admin/AdminUi";

interface PackForm {
  language_code: string;
  category: string;
  keywords: string; // comma-separated in the form, array in the DB
  weight: string;
  description: string;
  source_reference: string;
  is_active: boolean;
  sort_order: string;
}

const emptyForm: PackForm = {
  language_code: "en",
  category: "greeting",
  keywords: "",
  weight: "1",
  description: "",
  source_reference: "",
  is_active: true,
  sort_order: "0",
};

// The pack editor offers every language the site actually serves. The old
// single-entry list (English only) meant a reviewer could not tell whether
// multilingual packs were unsupported or simply missing from the dropdown.
// LANGUAGES is the same registry the language switcher renders, so the two
// can never disagree about which locales exist.
const PACK_LANGUAGES: Array<{ code: string; label: string }> = LANGUAGES.map(
  (l) => ({ code: l.value, label: `${l.label} (${l.nativeLabel})` }),
);

const CATEGORIES = [
  "greeting",
  "surface_paint",
  "surface_screed",
  "surface_pop",
  "surface_tile",
  "dimension_word",
  "unit_meter",
  "unit_feet",
  "region_hint",
  "coats_word",
];

function formFromPack(p: ConversationalLanguagePackRow): PackForm {
  return {
    language_code: p.language_code,
    category: p.category,
    keywords: p.keywords.join(", "),
    weight: String(p.weight),
    description: p.description ?? "",
    source_reference: p.source_reference,
    is_active: p.is_active,
    sort_order: String(p.sort_order),
  };
}

/** Trimmed keywords, each once (case-insensitive), in the order typed. */
function packKeywords(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const k of raw.split(",").map((x) => x.trim()).filter(Boolean)) {
    const key = k.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(k);
  }
  return out;
}

function validate(f: PackForm): string | null {
  if (!f.keywords.trim()) return "Keywords are required (comma-separated).";
  if (packKeywords(f.keywords).length === 0)
    return "At least one keyword is required.";
  const wRaw = f.weight.trim();
  const w = Number(wRaw);
  if (!wRaw || !Number.isFinite(w) || w <= 0)
    return "Weight must be a positive number: 1 for common words, higher for unambiguous markers.";
  if (!f.source_reference.trim())
    return "Source reference is required (phrase book or verified chat sample).";
  const sRaw = f.sort_order.trim();
  if (sRaw && !/^-?\d+$/.test(sRaw))
    return "Sort order must be a whole number.";
  return null;
}

function packLabel(p: Pick<ConversationalLanguagePackRow, "language_code" | "category">) {
  return `${p.language_code} ${p.category} pack`;
}

export default function AdminConversationalPacks() {
  const { t } = useLanguage();
  const [packs, setPacks] = useState<ConversationalLanguagePackRow[]>([]);
  const [logs, setLogs] = useState<ConversationalParseLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [logError, setLogError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ConversationalLanguagePackRow | null>(
    null,
  );
  const [form, setForm] = useState<PackForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const deletingRef = useRef(new Set<string>());
  const [deleting, setDeleting] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setLogError(null);
    try {
      const { data, error } = await fetchConversationalPacks();
      if (error) setLoadError(getSafeError(error, "Failed to load language packs."));
      else setPacks(data ?? []);
    } catch (err) {
      setLoadError(getSafeError(err, "Failed to load language packs."));
    }
    try {
      const logResult = await fetchConversationalParseLog(50);
      if (logResult.error)
        setLogError(getSafeError(logResult.error, "Failed to load recent parses."));
      else setLogs(logResult.data);
    } catch (err) {
      setLogError(getSafeError(err, "Failed to load recent parses."));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = <K extends keyof PackForm>(key: K, value: PackForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setMessage(null);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (p: ConversationalLanguagePackRow) => {
    setEditing(p);
    setForm(formFromPack(p));
    setFormError(null);
    setMessage(null);
    setError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (savingRef.current) return;
    setModalOpen(false);
    setFormError(null);
  };

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const save = async () => {
    if (savingRef.current) return;
    // Errors are shown inside the dialog: the page banner sat behind the
    // overlay, so a refused save looked like a button that did nothing.
    const v = validate(form);
    if (v) {
      setFormError(v);
      return;
    }
    setFormError(null);
    const payload = {
      language_code: form.language_code,
      category: form.category,
      keywords: packKeywords(form.keywords),
      weight: Number(form.weight.trim()),
      // null, not undefined: an emptied description must be cleared, and
      // undefined is dropped from the update so the old text stayed.
      description: form.description.trim() || null,
      source_reference: form.source_reference.trim(),
      is_active: form.is_active,
      sort_order: form.sort_order.trim() ? Number(form.sort_order.trim()) : 0,
    };
    const label = packLabel(payload);
    savingRef.current = true;
    setSaving(true);
    try {
      const { error, saved } = editing
        ? await updateConversationalPack(editing.id, payload)
        : await createConversationalPack(payload);
      if (error) {
        setFormError(getSafeError(error, "Failed to save the language pack."));
        return;
      }
      if (!saved) {
        setFormError(
          `The ${label} was not saved. Your account may not be allowed to change language packs.`,
        );
        return;
      }
      savingRef.current = false;
      setModalOpen(false);
      setMessage(editing ? `The ${label} was updated.` : `The ${label} was created.`);
      load();
    } catch (err) {
      setFormError(getSafeError(err, "Failed to save the language pack."));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const remove = async (p: ConversationalLanguagePackRow) => {
    if (deletingRef.current.has(p.id)) return;
    if (
      !window.confirm(
        `Delete the ${p.language_code}/${p.category} pack (${p.keywords.slice(0, 3).join(", ")}…)? The engine falls back to its built-in defaults for that category.`,
      )
    )
      return;
    setMessage(null);
    setError(null);
    deletingRef.current.add(p.id);
    setDeleting([...deletingRef.current]);
    try {
      const { error, deleted } = await deleteConversationalPack(p.id);
      if (error) setError(getSafeError(error, "Failed to delete the language pack."));
      else if (!deleted)
        setError(
          `The ${packLabel(p)} was not deleted. Your account may not be allowed to change language packs.`,
        );
      else {
        setPacks((prev) => prev.filter((x) => x.id !== p.id));
        setMessage(`The ${packLabel(p)} was deleted.`);
        load();
      }
    } catch (err) {
      setError(getSafeError(err, "Failed to delete the language pack."));
    } finally {
      deletingRef.current.delete(p.id);
      setDeleting([...deletingRef.current]);
    }
  };
  return (
    <div className="space-y-4">
      <AdminHeader
        title={t("Conversational Estimator: Language Packs")}
        subtitle="Keyword packs the WhatsApp estimator uses to detect English chat and to extract sizes, coats and regions. Every pack needs a source reference; the engine falls back to its built-in defaults only where a category is unconfigured."
        action={
          <AdminButton onClick={openCreate}>
            <Plus className="mr-1 inline h-4 w-4" /> {t("Add pack")}
          </AdminButton>
        }
      />

      {loadError && (
        <div role="alert">
          <StateMessage
            type="error"
            title={t("Could not load language packs")}
            message={loadError}
            action={<AdminButton onClick={() => load()}>{t("Try again")}</AdminButton>}
          />
        </div>
      )}
      {error && (
        <div role="alert">
          <StateMessage type="error" title={t("Error")} message={error} />
        </div>
      )}
      {message && !error && (
        <div role="status">
          <StateMessage type="empty" title={t("Done")} message={message} />
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="p-3">{t("Language")}</th>
              <th className="p-3">{t("Category")}</th>
              <th className="p-3">{t("Keywords")}</th>
              <th className="p-3 text-right">{t("Weight")}</th>
              <th className="p-3">{t("Source reference")}</th>
              <th className="p-3">{t("Active")}</th>
              <th className="p-3 text-right">{t("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {loading && packs.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-muted-foreground">
                  {t("Loading language packs…")}
                </td>
              </tr>
            ) : loadError && packs.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-muted-foreground">
                  The packs could not be read, so this table cannot say what
                  the estimator uses.
                </td>
              </tr>
            ) : packs.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="p-6 text-center text-muted-foreground"
                >
                  No packs configured. The estimator runs on its built-in
                  defaults until you add packs.
                </td>
              </tr>
            ) : (
              packs.map((p) => (
                <tr
                  key={p.id}
                  className="border-t border-border dark:border-white/5"
                >
                  <td className="p-3 font-medium">{p.language_code}</td>
                  <td className="p-3 text-xs">{p.category}</td>
                  <td
                    className="max-w-[260px] truncate p-3 text-xs"
                    title={p.keywords.join(", ")}
                  >
                    {p.keywords.join(", ")}
                  </td>
                  <td className="p-3 text-right font-mono text-xs">
                    {p.weight}
                  </td>
                  <td
                    className="max-w-[200px] truncate p-3 text-xs text-muted-foreground"
                    title={p.source_reference}
                  >
                    {p.source_reference}
                  </td>
                  <td className="p-3 text-xs">{p.is_active ? "Yes" : "No"}</td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <AdminIconButton
                        aria-label={`Edit ${packLabel(p)}`}
                        onClick={() => openEdit(p)}
                        title={t("Edit")}
                      >
                        <Pencil className="h-4 w-4" />
                      </AdminIconButton>
                      <AdminIconButton
                        aria-label={`Delete ${packLabel(p)}`}
                        disabled={deleting.includes(p.id)}
                        onClick={() => remove(p)}
                        title={t("Delete")}
                        variant="danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </AdminIconButton>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <h2 className="pt-4 text-lg font-semibold">
        {t("Recent parses (last 50)")}
      </h2>
      <p className="text-sm text-muted-foreground">
        What customers ask and what the engine found. Missing dimensions show up
        as intent + no estimate: that is the engine asking rather than guessing.
      </p>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="p-3">{t("When")}</th>
              <th className="p-3">{t("Language")}</th>
              <th className="p-3">{t("Intent")}</th>
              <th className="p-3">Estimate?</th>
              <th className="p-3">{t("Thread")}</th>
            </tr>
          </thead>
          <tbody>
            {logError ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-red-600" role="alert">
                  Recent parses could not be loaded: {logError}
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="p-6 text-center text-muted-foreground"
                >
                  {loading ? t("Loading…") : t("No parses logged yet.")}
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr
                  key={l.id}
                  className="border-t border-border dark:border-white/5"
                >
                  <td className="p-3 text-xs">
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td className="p-3 text-xs font-medium">
                    {l.detected_language}
                  </td>
                  <td className="p-3 text-xs">{l.intent}</td>
                  <td className="p-3 text-xs">
                    {l.had_estimate ? "Yes" : "Asked back"}
                  </td>
                  <td
                    className="max-w-[280px] truncate p-3 text-xs text-muted-foreground"
                    title={l.raw_thread}
                  >
                    {l.raw_thread.slice(0, 120)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pack-dialog-title"
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg bg-background p-4 shadow-lg"
          >
            <h2 id="pack-dialog-title" className="mb-3 text-lg font-semibold">
              {editing ? "Edit language pack" : "Add language pack"}
            </h2>
            {formError && (
              <div
                role="alert"
                className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400"
              >
                {formError}
              </div>
            )}
            <div className="grid gap-3">
              <AdminField label="Language">
                <select
                  value={form.language_code}
                  onChange={(e) => set("language_code", e.target.value)}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                >
                  {PACK_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </AdminField>
              <AdminField label="Category">
                <select
                  value={form.category}
                  onChange={(e) => set("category", e.target.value)}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </AdminField>
              <AdminField label="Keywords (comma-separated)">
                <AdminInput
                  value={form.keywords}
                  onChange={(e) => set("keywords", e.target.value)}
                  placeholder="abeg, oga, how far"
                />
              </AdminField>
              <AdminField label="Weight (positive number)">
                <AdminInput
                  type="text"
                  inputMode="decimal"
                  value={form.weight}
                  onChange={(e) => set("weight", e.target.value)}
                />
              </AdminField>
              <AdminField label="Source reference (required)">
                <AdminInput
                  value={form.source_reference}
                  onChange={(e) => set("source_reference", e.target.value)}
                />
              </AdminField>
              <AdminField label="Description (optional)">
                <AdminInput
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                />
              </AdminField>
              <AdminField label="Sort order">
                <AdminInput
                  type="text"
                  inputMode="numeric"
                  value={form.sort_order}
                  onChange={(e) => set("sort_order", e.target.value)}
                />
              </AdminField>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => set("is_active", e.target.checked)}
                />
                {t("Active")}
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <AdminButton
                variant="secondary"
                onClick={closeModal}
                disabled={saving}
              >
                {t("Cancel")}
              </AdminButton>
              <AdminButton onClick={save} disabled={saving}>
                {saving ? t("Saving…") : editing ? "Save changes" : "Create pack"}
              </AdminButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
