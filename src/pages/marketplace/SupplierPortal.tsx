/**
 * SupplierPortal — System C: Localized Supplier Onboarding & Live Price Management
 *
 * Free dashboard for material suppliers across 20+ countries to maintain their
 * live inventory and price lists. When a supplier updates prices, the calculation
 * engine's default database variables update instantly.
 */

import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { COUNTRY_OPTIONS } from "@/lib/international/countries";
import { ALL_20_MARKETS } from "@/lib/international/engine-inventory-types";
import {
  Store,
  Package,
  Plus,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Percent,
  Save,
  Truck,
  Phone,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/shadcn/card";
import { Badge } from "@/components/ui/shadcn/badge";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import { useLanguage } from "@/lib/i18n";
import { useMarket } from "@/lib/international/market-context";
import {
  fetchOwnSupplierProfile,
  saveSupplierProfile,
  saveSupplierInventoryItem,
} from "@/lib/international/supplier-inventory-engine";
import type {
  SupplierProfile,
  SupplierInventoryItem,
} from "@/types/hybrid-pricing";
import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";
import { NumericInput } from "@/components/ui/NumericInput";

const MARKET_OPTIONS = COUNTRY_OPTIONS.flatMap(
  (group) => group.countries,
).filter((country) =>
  ALL_20_MARKETS.includes(country.code as (typeof ALL_20_MARKETS)[number]),
);

/** The visitor's market when the portal covers it, otherwise Kenya. */
function portalMarket(code: string | undefined): string {
  const upper = (code || "").toUpperCase();
  return MARKET_OPTIONS.some((option) => option.code === upper) ? upper : "KE";
}

/** "1,250" or " 950.5 " → number; anything unreadable → NaN. */
function readPrice(raw: string): number {
  const cleaned = raw.replace(/,/g, "").trim();
  return cleaned === "" ? NaN : Number(cleaned);
}

/** A stable slug: "Cement, 42.5R (Dangote)" → "cement-42-5r-dangote". */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function SupplierPortal() {
  const { t } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const { marketCode: visitorMarket } = useMarket();
  // Opens on the visitor's market (it used to always open on Kenya) and
  // follows a late market detection until the supplier picks one.
  const [selectedCountry, setSelectedCountry] = useState<string>(() =>
    portalMarket(visitorMarket),
  );
  const marketPicked = useRef(false);
  useEffect(() => {
    if (!marketPicked.current) setSelectedCountry(portalMarket(visitorMarket));
  }, [visitorMarket]);
  const [profile, setProfile] = useState<SupplierProfile | null>(null);
  const [inventory, setInventory] = useState<SupplierInventoryItem[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set());
  const busy = useRef(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveSuccessId, setSaveSuccessId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const [newItemCategory, setNewItemCategory] = useState("cement");
  const [newItemPrice, setNewItemPrice] = useState("");
  const [newItemUnit, setNewItemUnit] = useState("50kg bag");
  const [companyName, setCompanyName] = useState("");
  const [city, setCity] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [addingItem, setAddingItem] = useState(false);
  const market = MARKET_OPTIONS.find((item) => item.code === selectedCountry);
  const currency = market?.currency || "";

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) {
        setLoadingData(false);
        setProfile(null);
        setInventory([]);
        return;
      }
      setLoadingData(true);
      setLoadError(null);
      try {
        // A failed read now throws instead of reading as "no profile".
        const ownProfile = await fetchOwnSupplierProfile(
          user.id,
          selectedCountry,
        );
        if (!active) return;
        setProfile(ownProfile);
        if (!ownProfile) {
          setInventory([]);
          return;
        }
        const { data, error } = await supabase
          .from("supplier_inventory_items")
          .select("*, supplier:supplier_profiles(*)")
          .eq("supplier_id", ownProfile.id)
          .eq("market_code", selectedCountry)
          .order("product_name");
        if (error) throw error;
        if (active) setInventory((data || []) as SupplierInventoryItem[]);
      } catch (error) {
        if (active)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load supplier records.",
          );
      } finally {
        if (active) setLoadingData(false);
      }
    }
    setActionError(null);
    setNotice(null);
    setFormError(null);
    setShowAddForm(false);
    setDirtyIds(new Set());
    void load();
    return () => {
      active = false;
    };
  }, [user, selectedCountry, reloadKey]);

  const markDirty = (id: string) =>
    setDirtyIds((prev) => new Set(prev).add(id));
  const clearDirty = (id: string) =>
    setDirtyIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

  const handleCreateProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !companyName.trim() || !city.trim() || !market) return;
    if (busy.current) return;
    busy.current = true;
    setSavingProfile(true);
    setActionError(null);
    try {
      const saved = await saveSupplierProfile({
        user_id: user.id,
        company_name: companyName.trim(),
        city: city.trim(),
        market_code: selectedCountry,
        country_name: market.name,
        email: user.email || "",
      });
      setProfile(saved);
      setNotice(`Supplier profile created for ${market.name}.`);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Supplier profile was not saved.",
      );
    } finally {
      busy.current = false;
      setSavingProfile(false);
    }
  };

  const handlePriceChange = (id: string, newPrice: number) => {
    setInventory((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, unit_price: newPrice } : item,
      ),
    );
    markDirty(id);
  };

  const handleStockToggle = (id: string) => {
    setInventory((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              in_stock: !item.in_stock,
              stock_status: !item.in_stock ? "in_stock" : "out_of_stock",
            }
          : item,
      ),
    );
    markDirty(id);
  };

  const handleSaveItem = async (item: SupplierInventoryItem) => {
    if (busy.current) return;
    // A cleared or negative box used to be saved as a live price of 0 / -5.
    if (!Number.isFinite(item.unit_price) || item.unit_price <= 0) {
      setNotice(null);
      setActionError(
        `Enter a price above 0 for ${item.product_name} before updating.`,
      );
      return;
    }
    busy.current = true;
    setSavingId(item.id);
    setActionError(null);
    setNotice(null);
    try {
      const saved = await saveSupplierInventoryItem(item);
      setInventory((prev) =>
        prev.map((entry) => (entry.id === item.id ? saved : entry)),
      );
      clearDirty(item.id);
      setSaveSuccessId(item.id);
      setNotice(`${item.product_name} updated.`);
      setTimeout(() => setSaveSuccessId(null), 2500);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? `${item.product_name}: ${error.message}`
          : `${item.product_name}: price update failed.`,
      );
    } finally {
      busy.current = false;
      setSavingId(null);
    }
  };

  const handleAddNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || busy.current) return;
    const name = newItemName.trim();
    const unit = newItemUnit.trim();
    const price = readPrice(newItemPrice);
    const problems: string[] = [];
    if (!name) problems.push("Enter the product name.");
    if (!unit) problems.push("Enter the unit it is sold by.");
    if (!Number.isFinite(price) || price <= 0)
      problems.push(`Enter the price in ${currency} as a number above 0.`);
    const slug = slugify(name);
    if (name && !slug)
      problems.push("Use letters or numbers in the product name.");
    // The form used to return silently on any of these.
    if (problems.length > 0) {
      setFormError(problems.join(" "));
      return;
    }
    setFormError(null);

    const newItem: Partial<SupplierInventoryItem> &
      Pick<
        SupplierInventoryItem,
        | "supplier_id"
        | "market_code"
        | "material_category"
        | "material_slug"
        | "product_name"
        | "unit"
        | "unit_price"
        | "currency"
      > = {
      supplier_id: profile.id,
      market_code: selectedCountry,
      category: newItemCategory,
      material_category: newItemCategory,
      material_slug: slug,
      product_name: name,
      unit,
      unit_price: price,
      currency,
      in_stock: true,
      stock_status: "in_stock",
      lead_time_days: 1,
      delivery_available: true,
      is_active: true,
    };

    busy.current = true;
    setAddingItem(true);
    setActionError(null);
    setNotice(null);
    try {
      const saved = await saveSupplierInventoryItem(newItem);
      // Saving a product you already list updates that row; it used to be
      // added again, showing the same product twice.
      const replaced = inventory.some((entry) => entry.id === saved.id);
      setInventory((prev) =>
        replaced
          ? prev.map((entry) => (entry.id === saved.id ? saved : entry))
          : [saved, ...prev],
      );
      setShowAddForm(false);
      setNewItemName("");
      setNewItemPrice("");
      setNotice(
        replaced
          ? `${name} was already listed; its price was updated.`
          : `${name} saved.`,
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Inventory item was not saved.",
      );
    } finally {
      busy.current = false;
      setAddingItem(false);
    }
  };

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: t("Marketplace"), path: "/marketplace" },
          { label: t("Supplier Portal") },
        ]}
        eyebrow={t("System C")}
        title={t("Localized Supplier Portal")}
        subtitle={t(
          "Manage your own market specific inventory. Saved quotes are not purchase orders, and pending supplier accounts are never labeled verified.",
        )}
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">
              Regional Market:
            </span>
            <select
              aria-label={t("Regional Market")}
              value={selectedCountry}
              onChange={(e) => {
                marketPicked.current = true;
                setSelectedCountry(e.target.value);
              }}
              className="text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 font-semibold text-slate-800 dark:text-slate-200"
            >
              {COUNTRY_OPTIONS.map((group) => (
                <optgroup key={group.group} label={group.group}>
                  {group.countries
                    .filter((c) =>
                      ALL_20_MARKETS.includes(
                        c.code as (typeof ALL_20_MARKETS)[number],
                      ),
                    )
                    .map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.currency})
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </div>
        }
      />

      <Container className="max-w-7xl space-y-6 pb-12 pt-6">
        {authLoading || loadingData ? (
          <Card>
            <CardContent className="p-6 text-sm text-slate-500">
              Loading supplier records…
            </CardContent>
          </Card>
        ) : null}
        {!authLoading && !user ? (
          <Card>
            <CardContent className="p-6 space-y-3">
              <h2 className="font-semibold">
                {t("Sign in to manage supplier listings")}
              </h2>
              <p className="text-sm text-muted-foreground">
                Supplier prices are account-owned and saved to the database.
                Demo inventory is not displayed as live pricing.
              </p>
              <Button asChild>
                <Link to="/login">{t("Sign in")}</Link>
              </Button>
            </CardContent>
          </Card>
        ) : null}
        {loadError && !loadingData ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            <span>
              Your supplier records for {market?.name} could not be loaded
              ({loadError}). Nothing has been changed.
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </Button>
          </div>
        ) : null}
        {user && !loadingData && !loadError && !profile ? (
          <Card>
            <CardHeader>
              <CardTitle>{t("Create your supplier profile")}</CardTitle>
              <CardDescription>
                Real supplier details only. New profiles require verification
                before quotes can be treated as verified.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleCreateProfile}
                className="grid gap-3 sm:grid-cols-3"
              >
                <Input
                  aria-label={t("Company name")}
                  placeholder={t("Company name")}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                />
                <Input
                  aria-label={t("City")}
                  placeholder={t("City")}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  required
                />
                <Button disabled={savingProfile}>
                  {savingProfile ? "Saving…" : "Create profile"}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : null}
        {actionError ? (
          <div
            role="alert"
            className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
          >
            {actionError}
          </div>
        ) : null}
        {notice ? (
          <div
            role="status"
            className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
          >
            {notice}
          </div>
        ) : null}
        {user &&
        profile &&
        inventory.length === 0 &&
        !loadingData &&
        !loadError ? (
          <Card>
            <CardContent className="p-6 text-sm text-muted-foreground">
              No saved supplier inventory in {market?.name} yet. Add a real
              quote to begin; no sample prices are used.
            </CardContent>
          </Card>
        ) : null}
        {user && profile ? (
          <>
            {/* Supplier Profile Banner */}
            <Card className="border-emerald-100 dark:border-emerald-950 bg-gradient-to-r from-emerald-50/50 via-white to-white dark:from-emerald-950/20 dark:via-slate-900 dark:to-slate-900">
              <CardContent className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-emerald-600 text-white shadow-sm">
                    <Store className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        {profile?.company_name || "Supplier workspace"}
                      </h2>
                      {profile?.is_verified ? (
                        <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300">
                          <CheckCircle2 className="w-3 h-3 mr-1 inline" />
                          {t("Verified supplier")}
                        </Badge>
                      ) : (
                        <Badge variant="outline">
                          {t("Pending verification")}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-3 mt-0.5">
                      <span>
                        {[
                          profile?.city || "Set your city",
                          profile?.country_name || market?.name,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                      {profile.address ? (
                        <>
                          <span>•</span>
                          <span>{profile.address}</span>
                        </>
                      ) : null}
                      <span>•</span>
                      <span className="flex items-center gap-1 font-mono text-slate-600">
                        <Phone className="w-3 h-3" />
                        {profile?.phone || "Contact not provided"}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <div className="text-right">
                    <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {profile?.is_verified
                        ? "Verified supplier listing"
                        : "Verification pending"}
                    </div>
                    <div className="text-xs text-slate-400">
                      {t(
                        "Quotes are shown only when account and market data qualify",
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Live Inventory List */}
            <Card className="border-slate-200 dark:border-slate-800">
              <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base font-semibold flex items-center gap-2">
                      <Package className="w-4 h-4 text-emerald-600" />
                      {t("Live Price List & Inventory Controls")}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Only successfully saved, eligible supplier quotes can be
                      considered by matching-market calculators. Listings are
                      not procurement orders.
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setShowAddForm(!showAddForm);
                      setFormError(null);
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    {t("Add Material Quote")}
                  </Button>
                </div>
              </CardHeader>

              {showAddForm && (
                <form
                  onSubmit={handleAddNewItem}
                  noValidate
                  className="p-4 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
                >
                  {formError ? (
                    <p
                      role="alert"
                      className="sm:col-span-5 text-xs font-medium text-rose-700"
                    >
                      {formError}
                    </p>
                  ) : null}
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      {t("Product Name")}
                    </label>
                    <Input
                      aria-label={t("Product Name")}
                      placeholder="e.g. Blue Triangle Cement"
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      className="h-8 text-xs bg-white dark:bg-slate-900"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      {t("Category")}
                    </label>
                    <select
                      aria-label={t("Category")}
                      value={newItemCategory}
                      onChange={(e) => setNewItemCategory(e.target.value)}
                      className="h-8 w-full text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 font-medium"
                    >
                      <option value="cement">{t("Cement")}</option>
                      <option value="steel">{t("Steel / Rebar")}</option>
                      <option value="aggregates">
                        {t("Aggregates / Sand")}
                      </option>
                      <option value="paint">{t("Paint")}</option>
                      <option value="roofing">{t("Roofing Sheets")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      {t("Unit")}
                    </label>
                    <Input
                      aria-label={t("Unit")}
                      placeholder="50kg bag, 12m length, ton"
                      value={newItemUnit}
                      onChange={(e) => setNewItemUnit(e.target.value)}
                      className="h-8 text-xs bg-white dark:bg-slate-900"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Price ({currency})
                    </label>
                    <Input
                      aria-label={`Price (${currency})`}
                      inputMode="decimal"
                      placeholder="950"
                      value={newItemPrice}
                      onChange={(e) => setNewItemPrice(e.target.value)}
                      className="h-8 text-xs bg-white dark:bg-slate-900 font-bold"
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={addingItem}
                      className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white w-full"
                    >
                      {addingItem ? "Saving…" : t("Save supplier quote")}
                    </Button>
                  </div>
                </form>
              )}

              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-900 text-xs text-slate-500 uppercase border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-3 px-4 font-semibold">
                          {t("Material / Product")}
                        </th>
                        <th className="py-3 px-3 font-semibold">
                          {t("Category")}
                        </th>
                        <th className="py-3 px-3 font-semibold">
                          {t("Live Price")}
                        </th>
                        <th className="py-3 px-3 font-semibold">
                          {t("Stock Availability")}
                        </th>
                        <th className="py-3 px-3 font-semibold">
                          {t("Bulk Discount Tier")}
                        </th>
                        <th className="py-3 px-4 text-right font-semibold">
                          {t("Actions")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {inventory.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40"
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {item.product_name}
                            </div>
                            <div className="text-xs text-slate-400 font-mono">
                              SKU: {item.sku || "CUSTOM-SUPPLIER"} • {item.unit}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <Badge
                              variant="outline"
                              className="text-xs capitalize"
                            >
                              {item.category || item.material_category}
                            </Badge>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5">
                              <NumericInput
                                aria-label={`Price for ${item.product_name} (${item.currency})`}
                                value={item.unit_price}
                                onValueChange={(n) =>
                                  handlePriceChange(item.id, n)
                                }
                                className="w-24 h-7 text-xs font-bold font-mono text-slate-900 dark:text-slate-100"
                              />
                              <span className="text-slate-500 font-medium">
                                {item.currency}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              aria-pressed={!!item.in_stock}
                              aria-label={`${item.product_name}: ${item.in_stock ? "In Stock" : "Out of Stock"}`}
                              onClick={() => handleStockToggle(item.id)}
                              className={`px-2 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${
                                item.in_stock
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                  : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${item.in_stock ? "bg-emerald-500" : "bg-rose-500"}`}
                              />
                              {item.in_stock ? "In Stock" : "Out of Stock"}
                            </button>
                          </td>
                          <td className="py-3 px-3 text-slate-500">
                            {item.bulk_discount_pct ? (
                              <span className="text-xs text-indigo-600 font-medium flex items-center gap-1">
                                <Percent className="w-3 h-3" />
                                {item.bulk_discount_pct}% off ≥{" "}
                                {item.bulk_discount_threshold} units
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">
                                {t("None")}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {dirtyIds.has(item.id) ? (
                              <span className="mr-2 text-xs text-amber-700">
                                Not saved — press Update
                              </span>
                            ) : null}
                            <Button
                              aria-label={`Update ${item.product_name}`}
                              size="sm"
                              variant="ghost"
                              onClick={() => handleSaveItem(item)}
                              disabled={savingId === item.id}
                              className="h-7 px-2.5 text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-700"
                            >
                              {saveSuccessId === item.id ? (
                                <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Live!
                                </span>
                              ) : (
                                <span className="flex items-center gap-1">
                                  <Save className="w-3.5 h-3.5" />
                                  {savingId === item.id
                                    ? "Updating..."
                                    : "Update"}
                                </span>
                              )}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        ) : null}
      </Container>
    </>
  );
}
