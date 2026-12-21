/**
 * Buyer: post a material request.
 *
 * One request covers a list of materials. Suppliers in the same market see it
 * and quote per line, which is what makes the quotations comparable later.
 */

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import { useAuth } from "@/lib/auth";
import { useSeo } from "@/lib/seo";
import { COUNTRY_OPTIONS } from "@/lib/international/countries";
import { useMarket } from "@/lib/international/market-context";
import {
  createMaterialRequest,
  validateRequestDraft,
  type RequestDraft,
  type RequestDraftItem,
} from "@/lib/suppliers/procurement";
import {
  SUPPLIER_CATEGORIES,
  categoryDefaultUnit,
} from "@/lib/suppliers/types";
import PageHeader from "@/components/ui/PageHeader";

const COUNTRIES = COUNTRY_OPTIONS.flatMap((group) => group.countries);

/** A material line as typed: numbers stay text until the request is sent. */
type FormItem = Omit<RequestDraftItem, "quantity" | "targetPrice"> & {
  quantityText: string;
  targetPriceText: string;
};

function blankItem(category: string): FormItem {
  return {
    materialCategory: category,
    materialSlug: null,
    productName: "",
    brand: null,
    specification: null,
    unit: categoryDefaultUnit(category),
    quantityText: "1",
    targetPriceText: "",
  };
}

/** Reads a typed number; blank and unreadable text are NaN, never 0. */
function readNumber(text: string): number {
  const trimmed = text.replace(/,/g, "").trim();
  return trimmed === "" ? Number.NaN : Number(trimmed);
}

function marketOrDefault(code: string | null | undefined): string | null {
  if (!code) return null;
  const upper = code.toUpperCase();
  const alias = upper === "UK" ? "GB" : upper;
  return COUNTRIES.some((c) => c.code === alias) ? alias : null;
}

export default function ProcurementNew() {
  const { user, loading: authLoading } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { marketCode: visitorMarket } = useMarket();
  const [marketCode, setMarketCode] = useState(
    () => marketOrDefault(visitorMarket) ?? "NG",
  );
  // The visitor's market can settle after the page opens; follow it until
  // they pick a market themselves.
  const marketTouched = useRef(false);
  useEffect(() => {
    const resolved = marketOrDefault(visitorMarket);
    if (resolved && !marketTouched.current) setMarketCode(resolved);
  }, [visitorMarket]);
  const [city, setCity] = useState("");
  const [neighbourhood, setNeighbourhood] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [neededBy, setNeededBy] = useState("");
  const [items, setItems] = useState<FormItem[]>(() => [
    blankItem(params.get("category") ?? SUPPLIER_CATEGORIES[0].slug),
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const submitting = useRef(false);

  useSeo({
    title: "Post a material request",
    description:
      "Describe the materials you need once and collect quotations from verified-level suppliers in your market.",
    canonicalPath: "/procurement/new",
    noIndex: true,
  });

  useEffect(() => {
    if (params.get("supplier")) {
      setNotes(
        (prev) => prev || "Requested through a supplier profile on FRELUX.",
      );
    }
  }, [params]);

  if (authLoading) {
    return (
      <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-16 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Checking your account…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-slate-900">
          Post a material request
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in so suppliers know who is asking.
        </p>
        <Link to="/login" className="mt-4 inline-block">
          <Button>Sign in</Button>
        </Link>
      </div>
    );
  }

  const updateItem = (index: number, patch: Partial<FormItem>) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  };

  const submit = async () => {
    if (submitting.current) return;
    const country = COUNTRIES.find((c) => c.code === marketCode);
    const draftItems: RequestDraftItem[] = items.map(
      ({ quantityText, targetPriceText, ...item }) => ({
        ...item,
        quantity: readNumber(quantityText),
        targetPrice:
          targetPriceText.trim() === "" ? null : readNumber(targetPriceText),
      }),
    );
    const draft: RequestDraft = {
      marketCode,
      currency: country?.currency ?? "NGN",
      city: city.trim() || null,
      neighbourhood: neighbourhood.trim() || null,
      title,
      notes: notes || null,
      neededBy: neededBy || null,
      visibility: "public",
      items: draftItems,
    };
    // Every problem is named at once, so the buyer can fix them in one pass.
    const found = validateRequestDraft(draft);
    if (found.length > 0) {
      setProblems(found);
      setError(null);
      return;
    }
    submitting.current = true;
    setProblems([]);
    setSaving(true);
    setError(null);
    const { request, error: createError } = await createMaterialRequest(
      user.id,
      draft,
    );
    submitting.current = false;
    setSaving(false);
    if (createError || !request) {
      setError(createError ?? "The request could not be created.");
      return;
    }
    navigate(`/procurement/${request.id}`);
  };

  return (
    <>
      <PageHeader
        variant="tool"
        backTo="/procurement"
        backLabel="Back to requests"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Procurement", path: "/procurement" },
          { label: "New request" },
        ]}
        eyebrow="Procurement"
        title="Post a material request"
        subtitle="Suppliers in your market see the list and quote per line. Nothing is ordered until you award a quotation."
      />
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:py-12">
        <section className="mt-5 space-y-2 text-sm">
          <Input
            aria-label="Request title"
            placeholder="What do you need? e.g. Blockwork materials for a duplex"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Market"
              value={marketCode}
              onChange={(e) => {
                marketTouched.current = true;
                setMarketCode(e.target.value);
              }}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              {COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
            <Input
              className="w-40"
              aria-label="City"
              placeholder="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
            <Input
              className="w-48"
              aria-label="Neighbourhood / site area"
              placeholder="Neighbourhood / site area"
              value={neighbourhood}
              onChange={(e) => setNeighbourhood(e.target.value)}
            />
            <Input
              className="w-40"
              type="date"
              value={neededBy}
              onChange={(e) => setNeededBy(e.target.value)}
              aria-label="Needed by"
            />
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            aria-label="Notes for suppliers"
            placeholder="Access notes, delivery instructions, quality requirements"
            className="w-full rounded-md border border-slate-200 p-3 text-sm"
          />
        </section>

        <section className="mt-5">
          <h2 className="text-sm font-semibold text-slate-900">Materials</h2>
          <div className="mt-2 space-y-3">
            {items.map((item, index) => (
              <div
                key={index}
                className="rounded-lg border border-slate-200 bg-white p-3"
              >
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label={`Line ${index + 1} category`}
                    value={item.materialCategory}
                    onChange={(e) =>
                      updateItem(index, {
                        materialCategory: e.target.value,
                        unit: categoryDefaultUnit(e.target.value),
                      })
                    }
                    className="h-9 rounded-md border border-slate-200 px-2 text-sm"
                  >
                    {SUPPLIER_CATEGORIES.map((category) => (
                      <option key={category.slug} value={category.slug}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                  <Input
                    className="min-w-0 flex-1"
                    aria-label={`Line ${index + 1} product`}
                    placeholder="Product, e.g. Dangote 42.5R cement"
                    value={item.productName}
                    onChange={(e) =>
                      updateItem(index, { productName: e.target.value })
                    }
                  />
                  <Input
                    className="w-32"
                    aria-label={`Line ${index + 1} specification`}
                    placeholder="Specification"
                    value={item.specification ?? ""}
                    onChange={(e) =>
                      updateItem(index, {
                        specification: e.target.value || null,
                      })
                    }
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Input
                    className="w-24"
                    inputMode="decimal"
                    value={item.quantityText}
                    onChange={(e) =>
                      updateItem(index, { quantityText: e.target.value })
                    }
                    aria-label={`Line ${index + 1} quantity`}
                  />
                  <Input
                    className="w-24"
                    aria-label={`Line ${index + 1} unit`}
                    placeholder="Unit"
                    value={item.unit}
                    onChange={(e) =>
                      updateItem(index, { unit: e.target.value })
                    }
                  />
                  <Input
                    className="w-32"
                    aria-label={`Line ${index + 1} target price (optional)`}
                    placeholder="Target price (optional)"
                    inputMode="decimal"
                    value={item.targetPriceText}
                    onChange={(e) =>
                      updateItem(index, { targetPriceText: e.target.value })
                    }
                  />
                  {items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) => prev.filter((_, i) => i !== index))
                      }
                      className="ml-auto inline-flex items-center gap-1 text-xs text-red-600 hover:underline"
                      aria-label={`Remove line ${index + 1}${
                        item.productName.trim()
                          ? ` (${item.productName.trim()})`
                          : ""
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() =>
              setItems((prev) => [
                ...prev,
                blankItem(SUPPLIER_CATEGORIES[0].slug),
              ])
            }
          >
            <Plus className="mr-2 h-4 w-4" /> Add material
          </Button>
        </section>

        {problems.length > 0 ? (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            <p className="font-medium">Fix these before publishing:</p>
            <ul className="mt-1 list-disc pl-5">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex items-center gap-3">
          <Button onClick={submit} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Publish request
          </Button>
          <span className="text-xs text-slate-500">
            Requests stay open for 14 days unless you close them.
          </span>
        </div>
      </div>
    </>
  );
}
