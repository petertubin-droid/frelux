import { useState, useEffect, useMemo, useRef } from "react";
import {
  getRegions,
  NIGERIA_STATES as NIGERIAN_STATES,
} from "@/lib/international/regions";
import LocationPicker from "@/components/ui/LocationPicker";
import { useLocation } from "@/lib/location";
import { fetchLocations } from "@/lib/pro-connect";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { Send, Loader2, Calculator, Info } from "lucide-react";
import { createListing } from "@/lib/marketplace";
import {
  checkBudgetRange,
  createSubmitLock,
} from "@/lib/marketplace/listing-rules";
import { useAuth } from "@/lib/auth";
import { PROJECT_TYPE_LABELS } from "@/types/marketplace";
import { useSeo } from "@/lib/seo";
import { getSafeError } from "@/lib/safeError";
import { Button } from "@/components/ui/shadcn/button";
import {
  isJobCountry,
  jobCountryForMarket,
  jobCountryName,
  jobCountryOptions,
  jobCurrencyFor,
} from "@/lib/marketplace/job-location";
import {
  clearListingDraft,
  loadListingDraft,
  saveListingDraft,
} from "@/lib/marketplace/listing-draft";
import { useMarket } from "@/lib/international/market-context";
import { currencySymbolOrCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";

export default function PostListing() {
  const { t: tr, language } = useLanguage();
  const { market } = useMarket();
  const navigate = useNavigate();
  const { user } = useAuth();
  useSeo({
    description: tr(
      "Describe your project and get bids from verified professionals.",
    ),
    title: tr("Post a Job, FRELUX Marketplace"),
    canonicalPath: "/marketplace/post",
  });

  const [searchParams] = useSearchParams();
  // A calculator can hand a job over in the link. Each value is only taken
  // when it is one the form can actually post: an unknown trade or a budget
  // that is not an amount is left for the client to fill in.
  const prefill = (() => {
    const ref = searchParams.get("estimate_ref")?.trim() || null;
    const type = searchParams.get("project_type");
    const amount = (v: string | null) =>
      v && checkBudgetRange(v, "").ok ? v.trim() : "";
    const t = searchParams.get("title")?.trim() ?? "";
    const p = {
      ref,
      title: t,
      projectType: type && type in PROJECT_TYPE_LABELS ? type : "",
      budgetMin: amount(searchParams.get("budget_min")),
      budgetMax: amount(searchParams.get("budget_max")),
    };
    return {
      ...p,
      any: Boolean(
        p.ref || p.title || p.projectType || p.budgetMin || p.budgetMax,
      ),
    };
  })();

  // What the client typed before being sent to sign in, for this same link.
  const search = searchParams.toString();
  const [draft] = useState(() => loadListingDraft(search));
  const validCountry = (c: string | undefined) =>
    c && isJobCountry(c) ? c.toUpperCase() : null;
  const validType = (v: string | undefined) =>
    v && v in PROJECT_TYPE_LABELS ? v : null;
  const validUrgency = (v: string | undefined) =>
    v && ["standard", "urgent", "flexible"].includes(v) ? v : null;

  const [title, setTitle] = useState(draft?.title ?? prefill.title);
  const [description, setDescription] = useState(draft?.description ?? "");
  const [projectType, setProjectType] = useState(
    validType(draft?.projectType) || prefill.projectType || "painting",
  );
  const [budgetMin, setBudgetMin] = useState(
    draft?.budgetMin ?? prefill.budgetMin,
  );
  const [budgetMax, setBudgetMax] = useState(
    draft?.budgetMax ?? prefill.budgetMax,
  );
  const [state, setState] = useState(draft?.state ?? "");
  // The job is filed in the visitor's own market (a US client is not filed
  // under Nigeria with a dollar budget) and follows the market until the
  // client picks a country. Every FRELUX market is on the list, so no job is
  // posted without a country (the column would default it to NG).
  const marketCountry = jobCountryForMarket(market.marketCode);
  const draftCountry = draft?.countryChosen
    ? validCountry(draft.country)
    : null;
  const [country, setCountry] = useState(draftCountry ?? marketCountry);
  const countryChosen = useRef(Boolean(draftCountry));
  const [city, setCity] = useState(draft?.city ?? "");
  const [area, setArea] = useState(draft?.area ?? "");
  // The budget is in the currency of the country the job is in, so a job in
  // Ghana is priced in cedis even when a Nigerian visitor posts it.
  const budgetCurrency = jobCurrencyFor(country, market.currencyCode);
  const countries = useMemo(() => jobCountryOptions(language), [language]);
  const budgetSymbol = currencySymbolOrCode(budgetCurrency);
  const [budgetCurrencyAtEntry, setBudgetCurrencyAtEntry] = useState<
    string | null
  >(() => (budgetMin || budgetMax ? budgetCurrency : null));
  const budgetCurrencyMoved =
    Boolean(budgetMin.trim() || budgetMax.trim()) &&
    budgetCurrencyAtEntry !== null &&
    budgetCurrencyAtEntry !== budgetCurrency;
  const noteBudgetEntry = () => setBudgetCurrencyAtEntry(budgetCurrency);
  const [userLocation, setUserLocation] =
    useState<ReturnType<typeof useLocation>["location"]>(null);
  const [dbLocations, setDbLocations] = useState<
    Awaited<ReturnType<typeof fetchLocations>>
  >([]);
  const [urgency, setUrgency] = useState(
    validUrgency(draft?.urgency) ?? "standard",
  );
  const [submitting, setSubmitting] = useState(false);
  // The disabled attribute only lands after a re-render; the lock is what
  // stops a fast second click posting the same job twice.
  const submitLock = useRef(createSubmitLock());
  const [error, setError] = useState("");
  const estimateRef = prefill.ref;

  // Load DB locations
  useEffect(() => {
    fetchLocations()
      .then(setDbLocations)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (countryChosen.current || country === marketCountry) return;
    setCountry(marketCountry);
    setState("");
  }, [marketCountry]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // A location picked in another country moves the job there, with that
    // place's region; otherwise it only fills the boxes left empty. A place
    // outside every FRELUX market fills nothing: its region and town are not
    // in the job's country.
    const picked = userLocation?.country?.toUpperCase();
    if (picked && !isJobCountry(picked)) return;
    if (picked && picked !== country) {
      countryChosen.current = true;
      setCountry(picked);
      setState(userLocation?.state ?? "");
      if (userLocation?.city) setCity(userLocation.city);
      return;
    }
    if (userLocation?.state && !state) setState(userLocation.state);
    if (userLocation?.city && !city) setCity(userLocation.city);
  }, [userLocation]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSubmit() {
    if (!submitLock.current.acquire()) return;
    try {
      await post();
    } finally {
      submitLock.current.release();
    }
  }

  async function post() {
    if (!user) {
      // Come back to this form, with the calculator's figures and everything
      // typed so far, after signing in.
      saveListingDraft(
        {
          title,
          description,
          projectType,
          urgency,
          budgetMin,
          budgetMax,
          country,
          countryChosen: countryChosen.current,
          state,
          city,
          area,
        },
        search,
      );
      const back = `/marketplace/post/${search ? `?${search}` : ""}`;
      navigate(`/login?redirect=${encodeURIComponent(back)}`);
      return;
    }
    setError("");
    if (!title.trim()) {
      setError(tr("Please enter a title for your job"));
      return;
    }
    const budget = checkBudgetRange(budgetMin, budgetMax);
    if (!budget.ok) {
      setError(tr(budget.error ?? "Check the budget amounts"));
      return;
    }
    // A pin only travels with the job when it is in the job's country: Accra's
    // coordinates are not posted on a job moved back to Nigeria.
    const pinCountry = userLocation?.country?.toUpperCase();
    const pin =
      userLocation && (!pinCountry || pinCountry === country)
        ? userLocation
        : null;
    setSubmitting(true);
    try {
      const listing = await createListing({
        user_id: user.id,
        title: title.trim(),
        latitude: pin?.latitude ?? undefined,
        longitude: pin?.longitude ?? undefined,
        description: description.trim() || undefined,
        project_type: projectType,
        budget_min: budget.min,
        budget_max: budget.max,
        currency: budgetCurrency,
        location_country: country,
        location_state: state.trim() || undefined,
        location_city: city.trim() || undefined,
        location_area: area.trim() || undefined,
        urgency,
        estimate_ref: estimateRef || undefined,
        scope_summary: {},
        expires_at: new Date(
          Date.now() + 30 * 24 * 60 * 60 * 1000,
        ).toISOString(),
      });
      clearListingDraft();
      navigate(`/marketplace/${listing.id}/`);
    } catch (e) {
      setError(
        tr(getSafeError(e, "We could not post your job. Please try again.")),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: tr("Home"), path: "/" },
          { label: tr("Marketplace"), path: "/marketplace" },
          { label: tr("Post a Job") },
        ]}
        eyebrow={tr("Marketplace")}
        title={tr("Post a Job")}
        subtitle={tr(
          "Describe your project and get bids from verified professionals.",
        )}
        backTo="/marketplace"
        backLabel={tr("Marketplace")}
      />

      <Container className="max-w-2xl pb-12 pt-6">
        {draft && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-lg bg-primary/5 border border-brand-purple/20 p-3 text-sm text-brand-purple"
          >
            <Info aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>
              {tr(
                "We kept what you typed before signing in. Check it and post.",
              )}
            </span>
          </div>
        )}
        {prefill.any && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-primary/5 border border-brand-purple/20 p-3 text-sm text-brand-purple">
            <Info aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>
              {tr("Pre-filled from your estimate. Adjust details as needed.")}
            </span>
          </div>
        )}

        {/* Form */}
        <div className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6 dark:border-white/5 dark:bg-card">
          {/* Title */}
          <div>
            <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
              {tr("Job Title")} *
            </label>
            <input
              aria-label={`${tr("Job Title")} *`}
              aria-required="true"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={tr("e.g. Paint a 3-bedroom flat")}
              className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
              {tr("Description")}
            </label>
            <textarea
              aria-label={tr("Description")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tr(
                "Describe the scope of work, number of rooms, condition of walls, any specific requirements...",
              )}
              rows={4}
              className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
            />
          </div>

          {/* Project type + urgency */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Project Type")}
              </label>
              <select
                aria-label={tr("Project Type")}
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              >
                {Object.entries(PROJECT_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {tr(label)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Urgency")}
              </label>
              <select
                aria-label={tr("Urgency")}
                value={urgency}
                onChange={(e) => setUrgency(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              >
                <option value="standard">{tr("Standard")}</option>
                <option value="urgent">{tr("Urgent")}</option>
                <option value="flexible">{tr("Flexible")}</option>
              </select>
            </div>
          </div>

          {/* Budget */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Budget Min")} ({budgetSymbol})
              </label>
              <input
                aria-label={`${tr("Budget Min")} (${budgetSymbol})`}
                type="text"
                inputMode="decimal"
                value={budgetMin}
                onChange={(e) => {
                  setBudgetMin(e.target.value);
                  noteBudgetEntry();
                }}
                placeholder="100000"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Budget Max")} ({budgetSymbol})
              </label>
              <input
                aria-label={`${tr("Budget Max")} (${budgetSymbol})`}
                type="text"
                inputMode="decimal"
                value={budgetMax}
                onChange={(e) => {
                  setBudgetMax(e.target.value);
                  noteBudgetEntry();
                }}
                placeholder="200000"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
          </div>
          {budgetCurrencyMoved && (
            <p
              role="status"
              className="-mt-2 text-xs text-amber-600 dark:text-amber-400"
            >
              {tr(
                "The budget is now in {currency}, the currency of {country}. Check the amounts.",
              )
                .replace("{currency}", budgetCurrency)
                .replace("{country}", jobCountryName(country, language))}
            </p>
          )}

          {/* Quick location detection */}
          <div className="mb-2">
            <LocationPicker
              onLocationChange={setUserLocation}
              showRadius={false}
              compact
            />
          </div>

          {/* Location */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Country")}
              </label>
              <select
                aria-label={tr("Country")}
                value={country}
                onChange={(e) => {
                  countryChosen.current = true;
                  // A region belongs to its country: Greater Accra is not a
                  // Nigerian state, so it never travels to the next country.
                  if (e.target.value !== country) setState("");
                  setCountry(e.target.value);
                }}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("State / Region")}
              </label>
              {country === "NG" ? (
                <select
                  aria-label={tr("State / Region")}
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                >
                  <option value="">{tr("Select state")}</option>
                  {(dbLocations.length > 0
                    ? [...new Set(dbLocations.map((l) => l.state))].sort()
                    : NIGERIAN_STATES
                  ).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              ) : getRegions(country) ? (
                <select
                  aria-label={tr("State / Region")}
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                >
                  <option value="">{tr("Select region")}</option>
                  {getRegions(country)!.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  aria-label={tr("State / Region")}
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder={tr("Region or province")}
                  className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                />
              )}
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("City")}
              </label>
              <input
                aria-label={tr("City")}
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={tr("Town or city")}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-card-foreground dark:text-muted-foreground/60">
                {tr("Area")}
              </label>
              <input
                aria-label={tr("Area")}
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder={tr("Neighbourhood or estate")}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2.5 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-500">
              {error}
            </p>
          )}

          <div className="flex gap-3 border-t border-border/50 pt-4 dark:border-white/5">
            <Button
              variant="default"
              onClick={handleSubmit}
              disabled={submitting || !title.trim()}
              className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Send aria-hidden="true" className="h-4 w-4" />
              )}
              {tr("Post Job")}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                clearListingDraft();
                navigate("/marketplace");
              }}
              className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-muted-foreground dark:border-white/10 dark:text-muted-foreground/80"
            >
              {tr("Cancel")}
            </Button>
          </div>
        </div>

        {/* Helper links */}
        {!prefill.any && (
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Link
              to="/calculators/"
              className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground hover:border-brand-purple hover:text-brand-purple dark:border-white/10 dark:text-muted-foreground"
            >
              <Calculator aria-hidden="true" className="h-4 w-4" />{" "}
              {tr("Run a calculator first for accurate scope")}
            </Link>
          </div>
        )}
      </Container>
    </>
  );
}
