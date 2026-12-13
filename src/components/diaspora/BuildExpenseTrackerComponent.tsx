import React, { useState, useEffect, useMemo, useRef, useId } from "react";
import {
  DollarSign,
  Receipt,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Download,
  Upload,
  Trash2,
  Eye,
  X,
  Building,
  Image as ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { formatByCode } from "@/lib/international/currency-format";
import { useMarket } from "@/lib/international/market-context";
import {
  BOQ_CATEGORIES,
  calculateBuildExpenseSummary,
  exportExpensesToCsv,
  loadSavedExpenses,
  saveExpensesToStorage,
  type BoqCategory,
  type ExpenseDisbursement,
  type PaymentRail,
  type ReceiptAttachment,
} from "@/lib/diaspora/build-expense-tracker";

const SPONSOR_CURRENCIES = [
  "USD",
  "GBP",
  "EUR",
  "CAD",
  "AUD",
  "NZD",
  "CHF",
  "JPY",
  "AED",
  "NGN",
  "GHS",
  "KES",
  "ZAR",
];

export default function BuildExpenseTrackerComponent({
  className = "",
}: {
  className?: string;
}) {
  const fieldId = useId();
  const { marketCode, market } = useMarket();
  const countryName = market.countryName;
  const currencyCode = market.currencyCode;
  const [data, setData] = useState(() => loadSavedExpenses(marketCode));
  const [loadedMarket, setLoadedMarket] = useState(marketCode);
  const [selectedCategoryFilter, setSelectedCategoryFilter] =
    useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeReceiptPreview, setActiveReceiptPreview] =
    useState<ReceiptAttachment | null>(null);

  // Form states for new disbursement
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [boqCategory, setBoqCategory] = useState<BoqCategory>(
    BOQ_CATEGORIES[1],
  );
  const [vendorName, setVendorName] = useState("");
  const [sponsorCurrency, setSponsorCurrency] = useState(() => {
    try {
      const saved = localStorage.getItem(
        `frelux_diaspora_sponsor_currency_${marketCode}`,
      );
      return saved && SPONSOR_CURRENCIES.includes(saved) ? saved : "USD";
    } catch {
      return "USD";
    }
  });
  const [sponsorAmount, setSponsorAmount] = useState<number>(1000);
  const localCurrency = currencyCode;
  const [fxRate, setFxRate] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [paymentRail, setPaymentRail] = useState<PaymentRail>(
    "Direct Bank Transfer",
  );
  const [notes, setNotes] = useState("");
  const [attachedReceipts, setAttachedReceipts] = useState<ReceiptAttachment[]>(
    [],
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setData(loadSavedExpenses(marketCode));
    setLoadedMarket(marketCode);
    try {
      const saved = localStorage.getItem(
        `frelux_diaspora_sponsor_currency_${marketCode}`,
      );
      setSponsorCurrency(
        saved && SPONSOR_CURRENCIES.includes(saved) ? saved : "USD",
      );
    } catch {
      setSponsorCurrency("USD");
    }
    setFxRate(0);
  }, [marketCode]);

  // Save changes to this browser only, isolated by the selected construction market.
  useEffect(() => {
    if (loadedMarket === marketCode)
      saveExpensesToStorage(data.expenses, data.budgets, marketCode);
  }, [data, loadedMarket, marketCode]);

  useEffect(() => {
    try {
      localStorage.setItem(
        `frelux_diaspora_sponsor_currency_${marketCode}`,
        sponsorCurrency,
      );
    } catch {
      /* browser storage may be unavailable */
    }
  }, [marketCode, sponsorCurrency]);

  const summary = useMemo(() => {
    return calculateBuildExpenseSummary(data.expenses, data.budgets, fxRate);
  }, [data, fxRate]);

  // Filtered expenses
  const filteredExpenses = useMemo(() => {
    return data.expenses.filter((item) => {
      if (
        selectedCategoryFilter !== "all" &&
        item.boqCategory !== selectedCategoryFilter
      ) {
        return false;
      }
      if (statusFilter === "verified" && item.receiptPhotos.length === 0)
        return false;
      if (statusFilter === "pending" && item.receiptPhotos.length > 0)
        return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchVendor = item.vendorName.toLowerCase().includes(q);
        const matchCat = item.boqCategory.toLowerCase().includes(q);
        if (!matchTitle && !matchVendor && !matchCat) return false;
      }
      return true;
    });
  }, [data.expenses, selectedCategoryFilter, statusFilter, searchQuery]);

  // Handle image upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadError(null);
    const imageFiles = Array.from(files).filter((file) =>
      ["image/jpeg", "image/png", "image/webp"].includes(file.type),
    );
    if (imageFiles.length !== files.length)
      setUploadError(
        "Receipt attachments must be image files (JPG, PNG or WebP). PDFs are not supported here.",
      );
    if (attachedReceipts.length + imageFiles.length > 5) {
      setUploadError("Attach up to five receipt images per disbursement.");
      e.target.value = "";
      return;
    }
    imageFiles.forEach((file) => {
      if (file.size > 8 * 1024 * 1024) {
        setUploadError(`${file.name} is over the 8 MB upload limit.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const source = event.target?.result as string;
        const image = new Image();
        image.onload = () => {
          const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          const context = canvas.getContext("2d");
          if (!context) {
            setUploadError("This browser could not process the receipt image.");
            return;
          }
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          const url = canvas.toDataURL("image/jpeg", 0.78);
          const newReceipt: ReceiptAttachment = {
            id: `rcpt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name.replace(/\.[^.]+$/, ".jpg"),
            url,
            uploadedAt: new Date().toISOString().slice(0, 10),
            sizeBytes: file.size,
          };
          setAttachedReceipts((prev) => [...prev, newReceipt]);
        };
        image.onerror = () =>
          setUploadError(
            `Could not read ${file.name}. Choose a valid image file.`,
          );
        image.src = source;
      };
      reader.onerror = () => setUploadError(`Could not read ${file.name}.`);
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const handleAddDisbursement = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !title.trim() ||
      sponsorAmount <= 0 ||
      !Number.isFinite(fxRate) ||
      fxRate <= 0
    )
      return;

    const localAmount = Math.round(sponsorAmount * fxRate);
    const newDisbursement: ExpenseDisbursement = {
      id: `exp-${Date.now()}`,
      date,
      title: title.trim(),
      sponsorCurrency,
      sponsorAmount,
      localCurrency,
      localAmount,
      fxRate,
      boqCategory,
      vendorName: vendorName.trim() || "Local Contractor / Supplier",
      paymentRail,
      receiptPhotos: attachedReceipts,
      status:
        attachedReceipts.length > 0 ? "receipt_attached" : "pending_receipt",
      notes: notes.trim(),
    };

    setData((prev) => ({
      ...prev,
      expenses: [newDisbursement, ...prev.expenses],
    }));

    // Reset form
    setTitle("");
    setVendorName("");
    setNotes("");
    setAttachedReceipts([]);
    setIsAddModalOpen(false);
  };

  const handleDeleteDisbursement = (id: string) => {
    if (window.confirm("Remove this disbursement record?")) {
      setData((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
    }
  };

  const handleExportCsv = () => {
    const csv = exportExpensesToCsv(data.expenses, summary);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `FRELUX_Build_Expenses_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/70 bg-card p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
              Diaspora Shield
            </span>
            <span className="text-xs text-muted-foreground">
              Dual-Currency BOQ Audit
            </span>
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-foreground">
            Build Expense &amp; Receipt Tracker
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Track sponsor disbursements against {countryName} BOQ milestones.
            Receipt attachments are supporting records, not independent
            verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="mr-2 flex items-center gap-2 text-xs text-muted-foreground">
            Funding currency
            <select
              value={sponsorCurrency}
              onChange={(event) => setSponsorCurrency(event.target.value)}
              disabled={data.expenses.length > 0}
              aria-label="Sponsor funding currency"
              className="h-9 rounded-md border border-border/70 bg-background px-2 text-xs text-foreground disabled:opacity-60"
            >
              {SPONSOR_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="gap-1.5 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" />
            Audit CSV
          </Button>
          <Button
            size="sm"
            onClick={() => setIsAddModalOpen(true)}
            className="gap-1.5 text-xs font-medium bg-primary text-primary-foreground"
          >
            <Plus className="h-4 w-4" />
            Log Disbursement
          </Button>
        </div>
      </div>

      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-xs text-muted-foreground">
        This ledger is stored in this browser only. It does not sync across
        devices, verify receipts, or prove that a transfer or site expense
        occurred. Export a CSV backup; uploaded receipt images stay in this
        browser’s local storage.
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border/70 bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total BOQ Budget</span>
            <Building className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-2 text-xl font-extrabold text-foreground">
            {formatByCode(summary.totalBudgetLocal, localCurrency)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {summary.effectiveAverageFxRate > 0
              ? `≈ ${formatByCode(summary.totalBudgetSponsor, sponsorCurrency)} (@ ${localCurrency}/${sponsorCurrency} ${summary.effectiveAverageFxRate})`
              : "Enter an observed exchange rate when recording a transfer"}
          </div>
        </div>

        <div className="rounded-xl border border-border/70 bg-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Disbursed</span>
            <DollarSign className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-2 text-xl font-extrabold text-foreground">
            {formatByCode(summary.totalDisbursedLocal, localCurrency)}
          </div>
          <div className="mt-1 text-xs font-medium text-primary">
            {formatByCode(summary.totalDisbursedSponsor, sponsorCurrency)}{" "}
            entered as sent
          </div>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
            <span className="font-medium">Receipts Attached</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
            {formatByCode(
              summary.totalVerifiedWithReceiptsLocal,
              localCurrency,
            )}
          </div>
          <div className="mt-1 text-xs text-emerald-600/90 dark:text-emerald-400">
            {Math.round(
              (summary.totalVerifiedWithReceiptsLocal /
                (summary.totalDisbursedLocal || 1)) *
                100,
            )}
            % of recorded spend has an attachment
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-400">
            <span className="font-medium">Pending Contractor Receipts</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-xl font-extrabold text-amber-700 dark:text-amber-300">
            {formatByCode(summary.totalPendingReceiptsLocal, localCurrency)}
          </div>
          <div className="mt-1 text-xs text-amber-600/90 dark:text-amber-400">
            {summary.unreceiptedCount} disbursement
            {summary.unreceiptedCount === 1 ? "" : "s"} missing proof
          </div>
        </div>
      </div>

      {/* BOQ Category Variance Progress */}
      <div className="rounded-xl border border-border/70 bg-card p-5">
        <div className="flex items-center justify-between border-b border-border/50 pb-3">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              BOQ Category Spend &amp; Receipt Audit
            </h3>
            <p className="text-xs text-muted-foreground">
              Reconciles entered field expenditures against BOQ categories for{" "}
              {countryName}. This is a local planning ledger, not proof of
              payment.
            </p>
          </div>
          <span className="text-xs font-semibold text-muted-foreground">
            Budget Variance:{" "}
            {formatByCode(summary.varianceLocal, localCurrency)}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {summary.categoryBreakdown.map((cat) => (
            <div
              key={cat.category}
              className="rounded-lg border border-border/60 bg-muted/20 p-3"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span
                  className="text-foreground truncate max-w-[200px]"
                  title={cat.category}
                >
                  {cat.category}
                </span>
                <span
                  className={
                    cat.status === "exceeded"
                      ? "text-red-600 font-bold"
                      : cat.status === "warning"
                        ? "text-amber-600 font-bold"
                        : "text-muted-foreground"
                  }
                >
                  {cat.percentUsed}%
                </span>
              </div>

              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full transition-all ${
                    cat.status === "exceeded"
                      ? "bg-red-500"
                      : cat.status === "warning"
                        ? "bg-amber-500"
                        : "bg-primary"
                  }`}
                  style={{ width: `${Math.min(100, cat.percentUsed)}%` }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  Spent: {formatByCode(cat.spentLocal, localCurrency)}
                </span>
                <label className="flex items-center gap-1">
                  Budget
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={cat.budgetLocal}
                    aria-label={`${cat.category} budget in ${localCurrency}`}
                    onChange={(event) => {
                      const amount = Math.max(
                        0,
                        Number(event.target.value) || 0,
                      );
                      setData((prev) => ({
                        ...prev,
                        budgets: { ...prev.budgets, [cat.category]: amount },
                      }));
                    }}
                    className="w-24 rounded border border-border bg-background px-1.5 py-1 text-[10px] text-foreground"
                  />
                  {localCurrency}
                </label>
                <span className="inline-flex items-center gap-0.5 text-primary">
                  <Receipt className="h-3 w-3" />
                  {cat.receiptsCount}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Disbursements Ledger */}
      <div className="rounded-xl border border-border/70 bg-card overflow-hidden shadow-sm">
        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-muted/30 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search disbursements or vendors…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 w-60 rounded-md border border-border/70 bg-card px-3 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <select
              value={selectedCategoryFilter}
              onChange={(e) => setSelectedCategoryFilter(e.target.value)}
              aria-label="Filter expenses by BOQ category"
              className="h-9 rounded-md border border-border/70 bg-card px-2.5 text-xs text-foreground"
            >
              <option value="all">All BOQ Categories</option>
              {BOQ_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-border/70 bg-card p-0.5 text-xs">
            <button
              onClick={() => setStatusFilter("all")}
              className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                statusFilter === "all"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              All ({data.expenses.length})
            </button>
            <button
              onClick={() => setStatusFilter("verified")}
              className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                statusFilter === "verified"
                  ? "bg-emerald-600 text-white"
                  : "text-muted-foreground"
              }`}
            >
              With Receipts
            </button>
            <button
              onClick={() => setStatusFilter("pending")}
              className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                statusFilter === "pending"
                  ? "bg-amber-600 text-white"
                  : "text-muted-foreground"
              }`}
            >
              Pending Proof ({summary.unreceiptedCount})
            </button>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-muted/50 font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Expense &amp; Category</th>
                <th className="px-4 py-3">Vendor / Recipient</th>
                <th className="px-4 py-3 text-right">
                  Sponsor ({sponsorCurrency})
                </th>
                <th className="px-4 py-3 text-right">Site ({localCurrency})</th>
                <th className="px-4 py-3 text-center">Receipts</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-8 text-center text-muted-foreground"
                  >
                    No disbursement records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((exp) => (
                  <tr
                    key={exp.id}
                    className="hover:bg-muted/20 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-muted-foreground whitespace-nowrap">
                      {exp.date}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">
                        {exp.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {exp.boqCategory}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-foreground">{exp.vendorName}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {exp.paymentRail}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-foreground whitespace-nowrap">
                      {formatByCode(exp.sponsorAmount, exp.sponsorCurrency)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-foreground whitespace-nowrap">
                      {formatByCode(exp.localAmount, exp.localCurrency)}
                      <div className="text-[10px] text-muted-foreground">
                        @ {exp.localCurrency}/{exp.sponsorCurrency} {exp.fxRate}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {exp.receiptPhotos.length > 0 ? (
                        <div className="flex items-center justify-center gap-1">
                          {exp.receiptPhotos.map((photo) => (
                            <button
                              key={photo.id}
                              type="button"
                              onClick={() => setActiveReceiptPreview(photo)}
                              title={`View ${photo.name}`}
                              className="group relative h-8 w-8 overflow-hidden rounded border border-border/80 bg-muted"
                            >
                              {photo.url.startsWith("data:image") ? (
                                <img
                                  src={photo.url}
                                  alt={photo.name}
                                  className="h-full w-full object-cover" decoding="async" loading="lazy" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center bg-primary/10 text-primary">
                                  <Receipt className="h-4 w-4" />
                                </div>
                              )}
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                                <Eye className="h-3 w-3" />
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400">
                          <AlertTriangle className="h-3 w-3" />
                          Missing
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      {exp.receiptPhotos.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Receipt Attached
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="h-3 w-3" />
                          No Receipt Attached
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDeleteDisbursement(exp.id)}
                        className="p-1 text-muted-foreground hover:text-red-600 transition"
                        title="Delete record"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Disbursement Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="relative w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsAddModalOpen(false)}
              className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-bold text-foreground">
              Log New Build Disbursement
            </h3>
            <p className="text-xs text-muted-foreground">
              Record funds sent to site and attach invoices, waybills, or
              receipt photos.
            </p>

            <form onSubmit={handleAddDisbursement} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor={`${fieldId}-description`}
                  className="block text-xs font-semibold text-foreground"
                >
                  Description / Milestone Purpose *
                </label>
                <input
                  id={`${fieldId}-description`}
                  type="text"
                  required
                  placeholder="e.g. 500 bags Dangote cement & 16mm rebar delivery"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={`${fieldId}-date`}
                    className="block text-xs font-semibold text-foreground"
                  >
                    Date
                  </label>
                  <input
                    id={`${fieldId}-date`}
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${fieldId}-category`}
                    className="block text-xs font-semibold text-foreground"
                  >
                    BOQ Milestone Category
                  </label>
                  <select
                    id={`${fieldId}-category`}
                    value={boqCategory}
                    onChange={(e) =>
                      setBoqCategory(e.target.value as BoqCategory)
                    }
                    className="mt-1 h-10 w-full rounded-md border border-border bg-background px-2 text-xs"
                  >
                    {BOQ_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={`${fieldId}-vendor`}
                    className="block text-xs font-semibold text-foreground"
                  >
                    Vendor / Recipient Name
                  </label>
                  <input
                    id={`${fieldId}-vendor`}
                    type="text"
                    placeholder="e.g. Lekki Depot or Site Engineer"
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${fieldId}-rail`}
                    className="block text-xs font-semibold text-foreground"
                  >
                    Payment Rail
                  </label>
                  <select
                    id={`${fieldId}-rail`}
                    value={paymentRail}
                    onChange={(e) =>
                      setPaymentRail(e.target.value as PaymentRail)
                    }
                    className="mt-1 h-10 w-full rounded-md border border-border bg-background px-2 text-xs"
                  >
                    <option value="Wire Transfer">
                      Wire Transfer (USD/EUR)
                    </option>
                    <option value="Direct Bank Transfer">
                      Direct Bank Transfer
                    </option>
                    <option value="Bitcoin / Lightning">
                      Bitcoin / Lightning (fees may apply)
                    </option>
                    <option value="Cash on Site">Cash on Site</option>
                    <option value="Card">Card</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor={`${fieldId}-amount`}
                    className="block text-xs font-semibold text-foreground"
                  >
                    Sponsor Amount ({sponsorCurrency})
                  </label>
                  <input
                    id={`${fieldId}-amount`}
                    type="number"
                    min="1"
                    step="any"
                    value={sponsorAmount}
                    onChange={(e) =>
                      setSponsorAmount(parseFloat(e.target.value) || 0)
                    }
                    className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${fieldId}-rate`}
                    className="block text-xs font-semibold text-foreground"
                  >
                    Entered Exchange Rate ({localCurrency}/{sponsorCurrency})
                  </label>
                  <input
                    id={`${fieldId}-rate`}
                    type="number"
                    min="1"
                    step="any"
                    value={fxRate}
                    onChange={(e) => setFxRate(parseFloat(e.target.value) || 0)}
                    className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                  />
                </div>
                <div>
                  <p className="block text-xs font-semibold text-foreground">
                    Site Equivalent
                  </p>
                  <div className="mt-1 flex h-10 w-full items-center rounded-md border border-border bg-muted/30 px-3 text-xs font-bold text-foreground">
                    {formatByCode(sponsorAmount * fxRate, localCurrency)}
                  </div>
                </div>
              </div>

              {/* Receipt File Upload */}
              <div className="rounded-lg border border-dashed border-border p-4 text-center">
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div className="flex flex-col items-center">
                  <Upload className="h-6 w-6 text-primary" />
                  <p className="mt-1 text-xs font-medium text-foreground">
                    Upload Contractor Receipt, Invoice or Waybill Photo
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    JPG, PNG or WebP only · up to 8 MB each · resized before
                    local storage
                  </p>
                  {uploadError ? (
                    <p role="alert" className="mt-2 text-xs text-destructive">
                      {uploadError}
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-2 text-xs"
                  >
                    Select Photos
                  </Button>
                </div>

                {attachedReceipts.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 text-left">
                    {attachedReceipts.map((rcpt, idx) => (
                      <div
                        key={rcpt.id}
                        className="flex items-center gap-1.5 rounded bg-muted px-2 py-1 text-xs"
                      >
                        <ImageIcon className="h-3 w-3 text-primary" />
                        <span className="truncate max-w-[120px]">
                          {rcpt.name}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachedReceipts((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          className="text-muted-foreground hover:text-red-500"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${fieldId}-notes`}
                  className="block text-xs font-semibold text-foreground"
                >
                  Audit Notes
                </label>
                <textarea
                  id={`${fieldId}-notes`}
                  rows={2}
                  placeholder="e.g. Delivery confirmed by structural engineer. 12 tons weighed at weighbridge."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-md border border-border bg-background p-2.5 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    !title.trim() ||
                    sponsorAmount <= 0 ||
                    !Number.isFinite(fxRate) ||
                    fxRate <= 0
                  }
                  className="bg-primary text-primary-foreground"
                >
                  Record Disbursement
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Preview Lightbox */}
      {activeReceiptPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="relative max-h-[90vh] max-w-2xl rounded-xl bg-card p-4 shadow-2xl">
            <button
              onClick={() => setActiveReceiptPreview(null)}
              className="absolute right-3 top-3 rounded-full bg-background/80 p-1.5 text-foreground hover:bg-background"
            >
              <X className="h-5 w-5" />
            </button>
            <h4 className="text-sm font-semibold text-foreground mb-2">
              {activeReceiptPreview.name}
            </h4>
            <div className="max-h-[75vh] overflow-auto rounded border bg-black/20 flex items-center justify-center p-2">
              {activeReceiptPreview.url.startsWith("data:image") ? (
                <img
                  src={activeReceiptPreview.url}
                  alt={activeReceiptPreview.name}
                  className="max-h-[70vh] w-auto object-contain rounded" decoding="async" loading="lazy" />
              ) : (
                <div className="py-16 text-center text-muted-foreground">
                  <Receipt className="mx-auto h-12 w-12 text-primary/60 mb-2" />
                  <p className="text-sm font-medium">
                    Digital Verification Waybill
                  </p>
                  <p className="text-xs">
                    Logged on {activeReceiptPreview.uploadedAt}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
