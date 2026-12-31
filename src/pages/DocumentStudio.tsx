import { UpgradeLink } from "@/components/app/UpgradeLink";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FolderOpen,
  FilePlus2,
  FileText,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/shadcn/dialog";
import { fetchUserProjects } from "@/lib/queries";
import type { DbUserProject } from "@/types/database";
import { convertSavedProjectToDocument } from "@/lib/document-studio";
import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/shadcn/button";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { useSubscription } from "@/lib/subscription";
import { ScreenProtection } from "@/components/documents/ScreenProtection";
import { DocumentSubscriptionGate } from "@/components/documents/DocumentSubscriptionGate";
import { canExportDocuments } from "@/lib/documents/document-access";
import {
  archiveStudioTemplate,
  downloadStudioDocument,
  generateStudioPdf,
  listStudioDocuments,
  listStudioTemplates,
  saveStudioTemplate,
  consumeStudioImport,
  safeText,
  studioEditorProblems,
  validateStudioConfig,
  type StudioBlock,
  type StudioConfig,
  type StudioDocument,
  type StudioTemplate,
} from "@/lib/document-studio";
import { toast } from "sonner";
import { useLanguage } from "@/lib/i18n";

const freshConfig = (): StudioConfig => ({
  pageSize: "a4",
  orientation: "portrait",
  currency: "NGN",
  locale: "en-NG",
  accentColor: "#7C3AED",
  watermark: true,
  blocks: [
    { id: crypto.randomUUID(), type: "heading", text: "Project details" },
    {
      id: crypto.randomUUID(),
      type: "paragraph",
      text: "Enter verified project or client information. This builder does not invent measurements, rates, taxes, or project details.",
    },
    {
      id: crypto.randomUUID(),
      type: "materials",
      title: "Materials schedule",
      rows: [],
    },
  ],
});
const types: StudioTemplate["document_type"][] = [
  "quotation",
  "material_schedule",
  "project_summary",
  "invoice",
  "labour_schedule",
  "bill_of_quantities",
];

export default function DocumentStudio() {
  const { t } = useLanguage();
  const { user, isAdmin } = useAuth();
  const subscription = useSubscription();
  const [searchParams] = useSearchParams();
  const [templates, setTemplates] = useState<StudioTemplate[]>([]);
  const [documents, setDocuments] = useState<StudioDocument[]>([]);
  const [active, setActive] = useState<StudioTemplate | null>(null);
  const [name, setName] = useState("Untitled document");
  const [docType, setDocType] =
    useState<StudioTemplate["document_type"]>("quotation");
  const [config, setConfig] = useState<StudioConfig>(freshConfig);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [subGateOpen, setSubGateOpen] = useState(false);
  const [userProjects, setUserProjects] = useState<DbUserProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [projectsError, setProjectsError] = useState(false);
  const busyRef = useRef(false);

  const handleOpenProjectModal = async () => {
    setProjectModalOpen(true);
    setLoadingProjects(true);
    setProjectsError(false);
    try {
      const res = await fetchUserProjects();
      if (res.error) throw new Error(res.error);
      setUserProjects(res.data || []);
    } catch {
      setUserProjects([]);
      setProjectsError(true);
      toast.error("Could not fetch your saved projects.");
    } finally {
      setLoadingProjects(false);
    }
  };

  const handleSelectProjectToImport = (proj: DbUserProject) => {
    try {
      const imported = convertSavedProjectToDocument(proj);
      setName(safeText(imported.title, 120));
      if (types.includes(imported.document_type)) {
        setDocType(imported.document_type);
      }
      setConfig((prev) => {
        const blocks: StudioBlock[] = [
          {
            id: crypto.randomUUID(),
            type: "heading",
            text: safeText(imported.title, 160),
          },
        ];
        if (imported.notes) {
          blocks.push({
            id: crypto.randomUUID(),
            type: "paragraph",
            text: safeText(imported.notes, 2000),
          });
        }
        if (imported.materials.length > 0) {
          blocks.push({
            id: crypto.randomUUID(),
            type: "materials",
            title: "Bill of Materials / Schedule",
            rows: imported.materials.map((m) => ({
              label: safeText(m.label, 120),
              quantity: Math.max(0, m.quantity),
              unit: safeText(m.unit, 24),
              unitPrice: Math.max(0, m.unitPrice),
            })),
          });
        }
        return {
          ...prev,
          currency: imported.currency,
          blocks,
        };
      });
      setActive(null);
      setProjectModalOpen(false);
      toast.success("Imported data from " + proj.name);
    } catch {
      toast.error("Failed to import saved project.");
    }
  };

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const canSave =
    isAdmin ||
    (subscription.isActive &&
      ["pro", "premium", "enterprise"].includes(subscription.plan));
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Clear the picker so choosing the same file again after an error retries.
    e.target.value = "";
    if (!file || !user) return;
    if (!canSave) {
      toast.error(
        "Custom logo branding requires a Professional plan or above.",
      );
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      toast.error("Please upload a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Logo file size must not exceed 2MB.");
      return;
    }
    setUploadingLogo(true);
    try {
      const ext =
        file.type === "image/png"
          ? "png"
          : file.type === "image/webp"
            ? "webp"
            : "jpg";
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("pdf-studio-logos")
        .upload(path, file, {
          upsert: false,
          contentType: file.type,
        });
      if (uploadError) throw uploadError;

      const { data: signData, error: signError } = await supabase.storage
        .from("pdf-studio-logos")
        .createSignedUrl(path, 3600);
      if (signError) throw signError;

      setConfig((c) => ({ ...c, logoPath: path, logoUrl: signData.signedUrl }));
      toast.success("Logo uploaded and attached to template.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to upload logo.",
      );
    } finally {
      setUploadingLogo(false);
    }
  };

  const removeLogo = () => {
    setConfig((c) => ({ ...c, logoPath: null, logoUrl: null }));
  };

  const [loadError, setLoadError] = useState(false);
  const loadSaved = useCallback(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    Promise.all([listStudioTemplates(), listStudioDocuments()])
      .then(([saved, docs]) => {
        setTemplates(saved);
        setDocuments(docs);
      })
      .catch(() => {
        setLoadError(true);
        toast.error("Could not load your saved documents.");
      })
      .finally(() => setLoading(false));
  }, [user]);
  useEffect(() => {
    loadSaved();
  }, [loadSaved]);
  useEffect(() => {
    if (!searchParams.has("calculatorImport")) return;
    try {
      const raw = consumeStudioImport();
      if (!raw || typeof raw !== "object") return;
      const parsed = raw as {
        title?: string;
        materials?: Array<{
          label: string;
          quantity: number;
          unit: string;
          unitPrice: number;
        }>;
        notes?: string;
        document_type?: StudioTemplate["document_type"];
        currency?: string;
      };
      const currencyCode = safeText(parsed.currency, 12).trim().toUpperCase();
      const importedCurrency = /^[A-Z]{3}$/.test(currencyCode)
        ? currencyCode
        : null;
      if (parsed.title) setName(safeText(parsed.title, 120));
      if (parsed.document_type && types.includes(parsed.document_type))
        setDocType(parsed.document_type);
      setConfig((prev) => {
        const blocks: StudioBlock[] = [
          {
            id: crypto.randomUUID(),
            type: "heading",
            text: safeText(parsed.title || "Project details", 160),
          },
        ];
        // No notes: leave the paragraph out rather than print an empty one.
        const importedNotes = safeText(parsed.notes || "", 2000);
        if (importedNotes.trim()) {
          blocks.push({
            id: crypto.randomUUID(),
            type: "paragraph",
            text: importedNotes,
          });
        }
        if (Array.isArray(parsed.materials) && parsed.materials.length > 0) {
          blocks.push({
            id: crypto.randomUUID(),
            type: "materials",
            title: "Materials schedule",
            rows: parsed.materials.map((m) => ({
              label: safeText(m.label, 160),
              quantity: Math.max(0, Number(m.quantity) || 0),
              unit: safeText(m.unit, 24),
              unitPrice: Math.max(0, Number(m.unitPrice) || 0),
            })),
          });
        }
        return {
          ...prev,
          // A calculator may hand over "ngn" or a currency name; only a
          // three-letter code is taken, otherwise the document keeps its own.
          currency: importedCurrency ?? prev.currency,
          blocks,
        };
      });
      toast.info(
        "Calculator data loaded into Document Studio. Review and customize before export.",
      );
    } catch {
      toast.error("The calculator data could not be imported safely.");
    }
  }, [searchParams]);

  const total = useMemo(
    () =>
      config.blocks.reduce(
        (sum, b) =>
          b.type === "materials"
            ? sum + b.rows.reduce((s, r) => s + r.quantity * r.unitPrice, 0)
            : sum,
        0,
      ),
    [config],
  );
  const problems = useMemo(() => studioEditorProblems(config), [config]);
  const updateBlock = (id: string, patch: Partial<StudioBlock>) =>
    setConfig((c) => ({
      ...c,
      blocks: c.blocks.map((b) =>
        b.id === id ? ({ ...b, ...patch } as StudioBlock) : b,
      ),
    }));
  const move = (index: number, direction: number) =>
    setConfig((c) => {
      const blocks = [...c.blocks];
      const next = index + direction;
      if (next < 0 || next >= blocks.length) return c;
      [blocks[index], blocks[next]] = [blocks[next], blocks[index]];
      return { ...c, blocks };
    });
  const addBlock = (type: StudioBlock["type"]) => {
    setConfig((c) => {
      let newBlock: StudioBlock;
      if (type === "materials") {
        newBlock = {
          id: crypto.randomUUID(),
          type: "materials",
          title: "Materials",
          rows: [],
        };
      } else if (type === "signature") {
        newBlock = {
          id: crypto.randomUUID(),
          type: "signature",
          title: "Signatures",
          clientName: "",
          clientRole: "Client",
          contractorName: "",
          contractorRole: "Contractor",
          date: new Date().toISOString().slice(0, 10),
        };
      } else if (type === "payment_schedule") {
        newBlock = {
          id: crypto.randomUUID(),
          type: "payment_schedule",
          title: "Payment Schedule",
          milestones: [
            { stage: "Mobilization", percentage: 30 },
            { stage: "Practical Completion", percentage: 70 },
          ],
        };
      } else {
        newBlock = {
          id: crypto.randomUUID(),
          type,
          text: type === "heading" ? "New section" : "Add verified notes here.",
        };
      }
      return { ...c, blocks: [...c.blocks, newBlock] };
    });
  };
  const loadTemplate = async (template: StudioTemplate) => {
    let validated: StudioConfig;
    try {
      validated = validateStudioConfig(template.config);
    } catch {
      // Leave the editor as it was: switching the name and type while keeping
      // the previous sections would mix two documents.
      toast.error("This template has invalid data.");
      return;
    }
    setActive(template);
    setName(template.name);
    setDocType(template.document_type);
    try {
      if (validated.logoPath && !validated.logoUrl) {
        const { data: signData } = await supabase.storage
          .from("pdf-studio-logos")
          .createSignedUrl(validated.logoPath, 3600);
        if (signData?.signedUrl) {
          validated.logoUrl = signData.signedUrl;
        }
      }
      setConfig(validated);
    } catch {
      toast.error("This template has invalid data.");
    }
  };
  const save = async () => {
    if (!canSave) {
      toast.error(
        "Saving reusable templates requires a paid FRELUX subscription.",
      );
      return;
    }
    if (problems.blocking.length > 0) {
      toast.error(problems.blocking[0]);
      return;
    }
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const saved = await saveStudioTemplate({
        id: active?.id,
        version: active?.version,
        name,
        document_type: docType,
        config,
      });
      setActive(saved);
      setTemplates((current) => [
        saved,
        ...current.filter((t) => t.id !== saved.id),
      ]);
      toast.success("Template saved.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save template.",
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const duplicate = async (template: StudioTemplate) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const copy = await saveStudioTemplate({
        name: `${template.name} copy`,
        document_type: template.document_type,
        config: template.config,
      });
      setTemplates((current) => [copy, ...current]);
      await loadTemplate(copy);
      toast.success("Template duplicated.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not duplicate template.",
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const archive = async (template: StudioTemplate) => {
    const editing = active?.id === template.id;
    const ok = window.confirm(
      editing
        ? `Archive "${template.name}"? It is open in the editor; unsaved changes will be cleared.`
        : `Archive "${template.name}"? It will be removed from My templates.`,
    );
    if (!ok) return;
    try {
      await archiveStudioTemplate(template.id);
      setTemplates((current) => current.filter((t) => t.id !== template.id));
      if (active?.id === template.id) {
        setActive(null);
        setName("Untitled document");
        setConfig(freshConfig());
      }
      toast.success("Template archived.");
    } catch {
      toast.error("Could not archive template.");
    }
  };
  const download = async () => {
    if (!canExportDocuments({ isPaid: subscription.isActive, isAdmin })) {
      setSubGateOpen(true);
      return;
    }
    if (problems.blocking.length > 0) {
      toast.error(problems.blocking[0]);
      return;
    }
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await generateStudioPdf(name, config);
      toast.success("PDF generated and saved to My Documents.");
      try {
        setDocuments(await listStudioDocuments());
      } catch {
        toast.error(
          "The PDF was generated, but My Documents could not be refreshed. Reload the page to see it.",
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "PDF could not be generated.",
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const reset = () => {
    setActive(null);
    setName("Untitled document");
    setDocType("quotation");
    setConfig(freshConfig());
  };
  const money = (n: number) => {
    try {
      return new Intl.NumberFormat(config.locale, {
        style: "currency",
        currency: config.currency,
      }).format(n);
    } catch {
      return `${config.currency} ${n.toFixed(2)}`;
    }
  };

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Document Studio") },
        ]}
        eyebrow={t("Documents")}
        title={t("Document Studio")}
        subtitle={t(
          "Build quotes, invoices and schedules from your saved projects and calculator runs, then export a branded PDF.",
        )}
      />

      <Container className="max-w-7xl pb-12 pt-8">
        <div className="mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
          <div>
            PDF export uses the signed-in account's server-side monthly
            allowance. Directly import line items and estimates from your saved
            project records or calculator runs. No taxes, measurements, or
            market prices are inferred.
          </div>
          {user && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenProjectModal}
              className="shrink-0 gap-2 border-primary/50 text-foreground hover:bg-primary/10"
            >
              <FolderOpen className="h-4 w-4 text-primary" />
              {t("Import from Project")}
            </Button>
          )}
        </div>
        <div className="grid gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
          <aside className="space-y-4 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{t("My templates")}</h2>
              <Button variant="outline" size="sm" onClick={reset}>
                <FilePlus2 className="mr-2 h-4 w-4" />
                {t("New")}
              </Button>
            </div>
            {!user && (
              <p className="text-sm text-muted-foreground">
                {t("Sign in to save and reuse templates.")}
              </p>
            )}
            {loading ? (
              <p className="text-sm text-muted-foreground">
                Loading templates…
              </p>
            ) : loadError ? (
              <div role="alert" className="space-y-2 text-sm text-destructive">
                <p>
                  {t("Your saved templates and documents could not be loaded.")}
                </p>
                <Button variant="outline" size="sm" onClick={loadSaved}>
                  {t("Try again")}
                </Button>
              </div>
            ) : templates.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("No saved templates yet.")}
              </p>
            ) : (
              <ul className="space-y-2">
                {templates.map((template) => (
                  <li
                    key={template.id}
                    className={`rounded-lg border p-3 ${active?.id === template.id ? "border-primary" : "border-border"}`}
                  >
                    <button
                      className="w-full text-left"
                      onClick={() => loadTemplate(template)}
                    >
                      <span className="block font-medium">{template.name}</span>
                      <span className="text-xs capitalize text-muted-foreground">
                        {template.document_type.replace(/_/g, " ")} · v
                        {template.version}
                      </span>
                    </button>
                    <div className="mt-2 flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Duplicate ${template.name}`}
                        onClick={() => duplicate(template)}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Archive ${template.name}`}
                        onClick={() => archive(template)}
                      >
                        <Archive className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t pt-4">
              <h3 className="mb-2 font-semibold">{t("My Documents")}</h3>
              {loadError ? null : documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("No generated PDFs yet.")}
                </p>
              ) : (
                <ul className="space-y-2">
                  {documents.map((document) => (
                    <li
                      key={document.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="min-w-0 truncate">
                        {document.file_name}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Download ${document.file_name}`}
                        onClick={() => {
                          if (
                            !canExportDocuments({
                              isPaid: subscription.isActive,
                              isAdmin,
                            })
                          ) {
                            setSubGateOpen(true);
                            return;
                          }
                          downloadStudioDocument(document.id).catch(() =>
                            toast.error("Could not download this document."),
                          );
                        }}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {subscription.isActive
                ? `Plan: ${subscription.plan}`
                : "Free plan"}{" "}
              · ask server for current usage when exporting.
            </p>
            <UpgradeLink
              className="text-sm text-primary underline"
              to="/pricing"
            >
              {t("View plans and billing")}
            </UpgradeLink>
          </aside>
          <section className="space-y-6">
            <div className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
              <label className="text-sm">
                {t("Template name")}
                <input
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="text-sm">
                {t("Document type")}
                <select
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2"
                  value={docType}
                  onChange={(e) =>
                    setDocType(
                      e.target.value as StudioTemplate["document_type"],
                    )
                  }
                >
                  {types.map((type) => (
                    <option key={type} value={type}>
                      {type.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                {t("Page size")}
                <select
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2"
                  value={config.pageSize}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      pageSize: e.target.value as StudioConfig["pageSize"],
                    }))
                  }
                >
                  <option value="a4">{t("A4")}</option>
                  <option value="a3">{t("A3")}</option>
                  <option value="letter">{t("US Letter")}</option>
                </select>
              </label>
              <label className="text-sm">
                {t("Orientation")}
                <select
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2"
                  value={config.orientation}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      orientation: e.target
                        .value as StudioConfig["orientation"],
                    }))
                  }
                >
                  <option value="portrait">{t("Portrait")}</option>
                  <option value="landscape">{t("Landscape")}</option>
                </select>
              </label>
              <label className="text-sm">
                {t("Currency (ISO 4217)")}
                <input
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2"
                  maxLength={3}
                  value={config.currency}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      currency: e.target.value.toUpperCase(),
                    }))
                  }
                />
              </label>
              <label className="text-sm">
                {t("Locale")}
                <input
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2"
                  maxLength={20}
                  value={config.locale}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, locale: e.target.value }))
                  }
                />
              </label>
              <label className="text-sm">
                {t("Accent color")}
                <input
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2"
                  type="color"
                  value={config.accentColor}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, accentColor: e.target.value }))
                  }
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={config.watermark}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, watermark: e.target.checked }))
                  }
                />{" "}
                FRELUX watermark
              </label>
              <div className="sm:col-span-2 rounded border border-border p-3 text-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">
                    {t("Company Logo (Professional+)")}
                  </span>
                  {config.logoPath && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={removeLogo}
                      className="h-7 text-xs text-destructive"
                    >
                      {t("Remove")}
                    </Button>
                  )}
                </div>
                {config.logoUrl ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={config.logoUrl}
                      alt={t("Company logo preview")}
                      className="h-10 w-auto max-w-32 object-contain rounded border border-border bg-white p-1"
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="text-xs text-muted-foreground truncate">
                      {config.logoPath}
                    </span>
                  </div>
                ) : (
                  <input
                    type="file"
                    aria-label={t("Company logo upload")}
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoUpload}
                    disabled={uploadingLogo || !canSave}
                    className="text-xs file:mr-2 file:rounded file:border-0 file:bg-primary file:px-2 file:py-1 file:text-xs file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
                  />
                )}
                {!canSave && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Upgrade to Professional to upload and display your custom
                    company branding on exports.
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  "heading",
                  "paragraph",
                  "materials",
                  "terms",
                  "signature",
                  "payment_schedule",
                ] as const
              ).map((type) => (
                <Button
                  key={type}
                  variant="outline"
                  onClick={() => addBlock(type)}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add {type.replace("_", " ")}
                </Button>
              ))}
            </div>
            <div className="space-y-3">
              {config.blocks.map((block, index) => (
                <article
                  key={block.id}
                  className="rounded-xl border border-border bg-card p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-medium capitalize">{block.type}</h3>
                    <div className="flex">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={t("Move section up")}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={t("Move section down")}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={t("Remove section")}
                        onClick={() =>
                          setConfig((c) => ({
                            ...c,
                            blocks: c.blocks.filter((b) => b.id !== block.id),
                          }))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  {block.type === "materials" ? (
                    <>
                      <input
                        aria-label={t("Materials section title")}
                        className="mb-3 w-full rounded border border-input bg-background px-3 py-2"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(block.id, { title: e.target.value })
                        }
                      />
                      <div className="space-y-2">
                        {block.rows.map((row, i) => (
                          <div
                            key={`${block.id}-${i}`}
                            className="grid gap-2 sm:grid-cols-4"
                          >
                            <input
                              aria-label={t("Material name")}
                              className="rounded border border-input bg-background px-2 py-2"
                              placeholder={t("Item")}
                              value={row.label}
                              onChange={(e) =>
                                updateBlock(block.id, {
                                  rows: block.rows.map((r, j) =>
                                    j === i
                                      ? { ...r, label: e.target.value }
                                      : r,
                                  ),
                                })
                              }
                            />
                            <input
                              aria-label={t("Quantity")}
                              className="rounded border border-input bg-background px-2 py-2"
                              type="number"
                              min="0"
                              step="any"
                              placeholder={t("Quantity")}
                              value={row.quantity || ""}
                              onChange={(e) =>
                                updateBlock(block.id, {
                                  rows: block.rows.map((r, j) =>
                                    j === i
                                      ? {
                                          ...r,
                                          quantity: Number(e.target.value),
                                        }
                                      : r,
                                  ),
                                })
                              }
                            />
                            <input
                              aria-label={t("Unit")}
                              className="rounded border border-input bg-background px-2 py-2"
                              placeholder={t("Unit")}
                              value={row.unit}
                              onChange={(e) =>
                                updateBlock(block.id, {
                                  rows: block.rows.map((r, j) =>
                                    j === i
                                      ? { ...r, unit: e.target.value }
                                      : r,
                                  ),
                                })
                              }
                            />
                            <div className="flex gap-1">
                              <input
                                aria-label={t("Unit price")}
                                className="min-w-0 flex-1 rounded border border-input bg-background px-2 py-2"
                                type="number"
                                min="0"
                                step="any"
                                placeholder={t("Unit price")}
                                value={row.unitPrice || ""}
                                onChange={(e) =>
                                  updateBlock(block.id, {
                                    rows: block.rows.map((r, j) =>
                                      j === i
                                        ? {
                                            ...r,
                                            unitPrice: Number(e.target.value),
                                          }
                                        : r,
                                    ),
                                  })
                                }
                              />
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={t("Remove material row")}
                                onClick={() =>
                                  updateBlock(block.id, {
                                    rows: block.rows.filter((_, j) => j !== i),
                                  })
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <Button
                        className="mt-3"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          updateBlock(block.id, {
                            rows: [
                              ...block.rows,
                              {
                                label: "",
                                quantity: 0,
                                unit: "",
                                unitPrice: 0,
                              },
                            ],
                          })
                        }
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        {t("Add material")}
                      </Button>
                    </>
                  ) : block.type === "signature" ? (
                    <div className="space-y-3">
                      <input
                        aria-label={t("Signature section title")}
                        className="w-full rounded border border-input bg-background px-3 py-2 text-sm font-medium"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(block.id, { title: e.target.value })
                        }
                        placeholder={t("Signatures Title")}
                      />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-2 rounded border border-border p-3">
                          <span className="text-xs font-semibold uppercase text-muted-foreground">
                            {t("Client Representative")}
                          </span>
                          <input
                            aria-label={t("Client name")}
                            className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm"
                            placeholder={t("Client Name")}
                            value={block.clientName}
                            onChange={(e) =>
                              updateBlock(block.id, {
                                clientName: e.target.value,
                              })
                            }
                          />
                          <input
                            aria-label={t("Client role")}
                            className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm"
                            placeholder={t("Title/Role (e.g. Owner)")}
                            value={block.clientRole}
                            onChange={(e) =>
                              updateBlock(block.id, {
                                clientRole: e.target.value,
                              })
                            }
                          />
                        </div>
                        <div className="space-y-2 rounded border border-border p-3">
                          <span className="text-xs font-semibold uppercase text-muted-foreground">
                            {t("Contractor / Firm")}
                          </span>
                          <input
                            aria-label={t("Contractor name")}
                            className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm"
                            placeholder={t("Contractor Name")}
                            value={block.contractorName}
                            onChange={(e) =>
                              updateBlock(block.id, {
                                contractorName: e.target.value,
                              })
                            }
                          />
                          <input
                            aria-label={t("Contractor role")}
                            className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm"
                            placeholder={t("Title/Role (e.g. Lead Engineer)")}
                            value={block.contractorRole}
                            onChange={(e) =>
                              updateBlock(block.id, {
                                contractorRole: e.target.value,
                              })
                            }
                          />
                        </div>
                      </div>
                      <input
                        aria-label={t("Signature date")}
                        className="w-full rounded border border-input bg-background px-2 py-1.5 text-sm"
                        type="date"
                        value={block.date}
                        onChange={(e) =>
                          updateBlock(block.id, { date: e.target.value })
                        }
                      />
                    </div>
                  ) : block.type === "payment_schedule" ? (
                    <div className="space-y-3">
                      <input
                        aria-label={t("Payment schedule title")}
                        className="w-full rounded border border-input bg-background px-3 py-2 text-sm font-medium"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(block.id, { title: e.target.value })
                        }
                        placeholder={t("Payment Schedule Title")}
                      />
                      <div className="space-y-2">
                        {block.milestones.map((m, i) => (
                          <div key={i} className="grid gap-2 sm:grid-cols-3">
                            <input
                              aria-label={t("Milestone stage")}
                              className="rounded border border-input bg-background px-2 py-1.5 text-sm"
                              placeholder={t("Stage/Milestone")}
                              value={m.stage}
                              onChange={(e) =>
                                updateBlock(block.id, {
                                  milestones: block.milestones.map((ms, j) =>
                                    j === i
                                      ? { ...ms, stage: e.target.value }
                                      : ms,
                                  ),
                                })
                              }
                            />
                            <input
                              aria-label={t("Milestone percentage")}
                              className="rounded border border-input bg-background px-2 py-1.5 text-sm"
                              type="number"
                              min="0"
                              max="100"
                              placeholder={t("Percentage (%)")}
                              value={m.percentage || ""}
                              onChange={(e) =>
                                updateBlock(block.id, {
                                  milestones: block.milestones.map((ms, j) =>
                                    j === i
                                      ? {
                                          ...ms,
                                          percentage: Number(e.target.value),
                                        }
                                      : ms,
                                  ),
                                })
                              }
                            />
                            <div className="flex gap-1">
                              <input
                                aria-label={t("Milestone amount")}
                                className="min-w-0 flex-1 rounded border border-input bg-background px-2 py-1.5 text-sm"
                                type="number"
                                min="0"
                                placeholder={t("Amount (optional)")}
                                value={m.amount || ""}
                                onChange={(e) =>
                                  updateBlock(block.id, {
                                    milestones: block.milestones.map((ms, j) =>
                                      j === i
                                        ? {
                                            ...ms,
                                            amount: e.target.value
                                              ? Number(e.target.value)
                                              : undefined,
                                          }
                                        : ms,
                                    ),
                                  })
                                }
                              />
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={t("Remove milestone")}
                                onClick={() =>
                                  updateBlock(block.id, {
                                    milestones: block.milestones.filter(
                                      (_, j) => j !== i,
                                    ),
                                  })
                                }
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          updateBlock(block.id, {
                            milestones: [
                              ...block.milestones,
                              { stage: "New milestone", percentage: 0 },
                            ],
                          })
                        }
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        {t("Add milestone")}
                      </Button>
                    </div>
                  ) : (
                    <textarea
                      className="min-h-24 w-full rounded border border-input bg-background px-3 py-2"
                      maxLength={block.type === "heading" ? 160 : 3000}
                      value={block.text}
                      onChange={(e) =>
                        updateBlock(block.id, { text: e.target.value })
                      }
                    />
                  )}
                </article>
              ))}
            </div>
            {(problems.blocking.length > 0 || problems.warnings.length > 0) && (
              <div className="space-y-1 text-sm">
                {problems.blocking.length > 0 && (
                  <ul
                    role="alert"
                    aria-label={t("Fix before export")}
                    className="list-disc pl-5 text-destructive"
                  >
                    {problems.blocking.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                )}
                {problems.warnings.length > 0 && (
                  <ul
                    role="status"
                    className="list-disc pl-5 text-amber-700 dark:text-amber-400"
                  >
                    {problems.warnings.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={save}
                disabled={busy || !user || !canSave}
                aria-busy={busy}
              >
                {/* The label stays while busy so the button never loses its
                    name; only the icon turns into a spinner. */}
                {busy ? (
                  <Loader2
                    className="mr-2 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Save className="mr-2 h-4 w-4" aria-hidden="true" />
                )}
                Save template
              </Button>
              <Button
                variant="outline"
                onClick={download}
                disabled={busy || problems.blocking.length > 0}
              >
                <Download className="mr-2 h-4 w-4" />
                {t("Export PDF")}
              </Button>
              <Button variant="ghost" onClick={reset}>
                {t("Reset editor")}
              </Button>
            </div>
            {!canSave && (
              <p className="text-sm text-muted-foreground">
                Saving templates is available on paid plans. Basic editing and
                export usage are governed by your account's server-side
                allowance.{" "}
                <UpgradeLink className="text-primary underline" to="/pricing">
                  {t("Compare plans")}
                </UpgradeLink>
                .
              </p>
            )}
            <section
              className="rounded-xl border border-border bg-white p-6 text-slate-900 shadow-sm"
              aria-label={t("Document preview")}
            >
              <div
                className="mb-4 h-1 rounded"
                style={{ backgroundColor: config.accentColor }}
              />
              <div className="mb-3 flex items-center justify-between">
                <div className="text-xs font-bold tracking-widest text-slate-500">
                  FRELUX {config.watermark ? "· WATERMARKED" : ""}
                </div>
                {config.logoUrl && (
                  <img
                    src={config.logoUrl}
                    alt={t("Company logo")}
                    className="h-8 w-auto max-w-28 object-contain"
                    loading="lazy"
                    decoding="async"
                  />
                )}
              </div>
              <h2 className="mb-5 text-2xl font-bold">
                {name || "Untitled document"}
              </h2>
              {config.blocks.map((block) => {
                if (block.type === "heading") {
                  return (
                    <h3
                      key={block.id}
                      className="mb-2 mt-4 text-lg font-semibold"
                      style={{ color: config.accentColor }}
                    >
                      {block.text}
                    </h3>
                  );
                }
                if (block.type === "paragraph" || block.type === "terms") {
                  return (
                    <p
                      key={block.id}
                      className="mb-3 whitespace-pre-wrap text-sm"
                    >
                      {block.text}
                    </p>
                  );
                }
                if (block.type === "materials") {
                  return (
                    <div key={block.id} className="mb-4">
                      <h3 className="mb-2 font-semibold">{block.title}</h3>
                      {block.rows.map((row, i) => (
                        <div
                          key={i}
                          className="grid grid-cols-2 border-b py-1 text-xs sm:grid-cols-5"
                        >
                          <span>{row.label || "—"}</span>
                          <span>{row.quantity}</span>
                          <span>{row.unit}</span>
                          <span>{money(row.unitPrice)}</span>
                          <span>{money(row.quantity * row.unitPrice)}</span>
                        </div>
                      ))}
                    </div>
                  );
                }
                if (block.type === "signature") {
                  return (
                    <div
                      key={block.id}
                      className="my-6 rounded border border-slate-200 p-4"
                    >
                      <h4 className="mb-4 font-semibold text-slate-800">
                        {block.title}
                      </h4>
                      <div className="grid grid-cols-2 gap-6 text-xs text-slate-700">
                        <div>
                          <div className="h-8 border-b border-dashed border-slate-300" />
                          <p className="mt-1 font-medium">
                            {block.clientName || "Client Name"}
                          </p>
                          <p className="text-slate-500">
                            {block.clientRole || "Client Representative"}
                          </p>
                        </div>
                        <div>
                          <div className="h-8 border-b border-dashed border-slate-300" />
                          <p className="mt-1 font-medium">
                            {block.contractorName || "Contractor Name"}
                          </p>
                          <p className="text-slate-500">
                            {block.contractorRole ||
                              "Contractor Representative"}
                          </p>
                        </div>
                      </div>
                      {block.date ? (
                        <p className="mt-3 text-right text-xs text-slate-400">
                          Date: {block.date}
                        </p>
                      ) : null}
                    </div>
                  );
                }
                if (block.type === "payment_schedule") {
                  return (
                    <div key={block.id} className="my-4">
                      <h4 className="mb-2 font-semibold text-slate-800">
                        {block.title}
                      </h4>
                      <div className="space-y-1 text-xs">
                        {block.milestones.map((m, i) => (
                          <div
                            key={i}
                            className="flex justify-between border-b py-1"
                          >
                            <span>
                              {m.stage} ({m.percentage}%)
                            </span>
                            <span>
                              {m.amount !== undefined ? money(m.amount) : "—"}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }
                return null;
              })}
              <div className="mt-4 border-t pt-3 text-right font-semibold">
                Material subtotal: {money(total)}
              </div>
              <p className="mt-5 text-right text-xs text-slate-500">
                Preview is illustrative; PDF export is generated by the same
                structured content configuration.
              </p>
            </section>
          </section>
        </div>

        <Dialog open={projectModalOpen} onOpenChange={setProjectModalOpen}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>{t("Import from Saved Project")}</DialogTitle>
              <DialogDescription>
                Select a project from your workspace to populate Document Studio
                line items, materials, and notes.
              </DialogDescription>
            </DialogHeader>

            <div className="max-h-[60vh] overflow-y-auto space-y-3 py-2">
              {loadingProjects ? (
                <div className="flex items-center justify-center p-8 text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin mr-2" />
                  {t("Loading your projects...")}
                </div>
              ) : projectsError ? (
                <div
                  role="alert"
                  className="space-y-3 p-6 text-center text-sm text-destructive"
                >
                  <p>{t("Your saved projects could not be loaded.")}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleOpenProjectModal}
                  >
                    {t("Try again")}
                  </Button>
                </div>
              ) : userProjects.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">
                  {t("No saved projects found in your workspace.")}
                </p>
              ) : (
                userProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="flex items-center justify-between rounded-lg border border-border p-3 hover:bg-muted/50 transition-colors"
                  >
                    <div className="min-w-0 pr-3">
                      <h4 className="font-medium text-foreground truncate">
                        {proj.name}
                      </h4>
                      <p className="text-xs text-muted-foreground capitalize">
                        {proj.project_type.replace(/_/g, " ")} •{" "}
                        {new Date(proj.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleSelectProjectToImport(proj)}
                    >
                      {t("Import")}
                    </Button>
                  </div>
                ))
              )}
            </div>
          </DialogContent>
        </Dialog>

        <DocumentSubscriptionGate
          open={subGateOpen}
          onOpenChange={setSubGateOpen}
          featureName="Document Studio PDF Export"
          documentTitle={name}
        />
      </Container>
    </>
  );
}
