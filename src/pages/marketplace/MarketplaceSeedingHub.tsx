import React, { useState } from "react";
import { useSeo } from "@/lib/seo";
import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import {
  Users2,
  Building,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  Send,
  UserPlus,
  Compass,
  MapPin,
  ExternalLink,
} from "lucide-react";
import {
  LAUNCH_TERRITORIES,
  getTerritoryLiquidity,
  submitConciergeRequest,
  nominateArtisanForEscrow,
  listSavedConciergeRequests,
  listSavedArtisanNominations,
  type LiquidityTier,
  type TerritoryLiquidityProfile,
} from "@/lib/marketplace/liquidity-seeding-protocol";

export default function MarketplaceSeedingHub() {
  const { t: tr } = useLanguage();
  useSeo({
    title: "Marketplace Seeding Planning Prototype | FRELUX",
    description:
      "Planning prototype for FRELUX marketplace coverage by territory. Send a concierge sourcing request or nominate a trusted local contractor for manual review.",
    canonicalPath: "/pro-connect/liquidity",
    // Territory figures and partner labels are planning examples, so this
    // page is kept out of search results until they are real network data.
    noIndex: true,
  });

  const [activeTierFilter, setActiveTierFilter] = useState<
    LiquidityTier | "all"
  >("all");
  const [selectedTerritory, setSelectedTerritory] =
    useState<TerritoryLiquidityProfile>(LAUNCH_TERRITORIES[0]);
  const [searchQuery, setSearchQuery] = useState("");

  // Concierge Form State
  const [conciergeName, setConciergeName] = useState("");
  const [conciergeEmail, setConciergeEmail] = useState("");
  const [conciergeTrade, setConciergeTrade] = useState(
    "Structural Concrete & Rebar",
  );
  // No default budget: a pre-filled "$25,000 USD" was submitted as the
  // visitor's budget in every market, in a currency most of them do not use.
  const [conciergeBudget, setConciergeBudget] = useState("");
  const [conciergeFeedback, setConciergeFeedback] = useState<string | null>(
    null,
  );
  const [conciergeError, setConciergeError] = useState<string | null>(null);
  const [conciergeSending, setConciergeSending] = useState(false);

  // Nomination Form State
  const [nomArtisanName, setNomArtisanName] = useState("");
  const [nomArtisanPhone, setNomArtisanPhone] = useState("");
  const [nomArtisanTrade, setNomArtisanTrade] = useState(
    "Master Mason / Bricklayer",
  );
  const [nomCity, setNomCity] = useState("");
  const [nomEmail, setNomEmail] = useState("");
  const [nomFeedback, setNomFeedback] = useState<string | null>(null);
  const [nomError, setNomError] = useState<string | null>(null);
  const [nomSending, setNomSending] = useState(false);

  const filteredTerritories = LAUNCH_TERRITORIES.filter((t) => {
    if (activeTierFilter !== "all" && t.tier !== activeTierFilter) return false;
    if (
      searchQuery.trim() &&
      !t.territoryName.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !t.countryName.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const handleConciergeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (conciergeSending) return;
    const name = conciergeName.trim();
    const email = conciergeEmail.trim();
    if (!name || !email) {
      setConciergeError(tr("Enter your name and email."));
      return;
    }
    const territory = selectedTerritory;
    setConciergeError(null);
    setConciergeSending(true);
    try {
      await submitConciergeRequest({
        clientName: name,
        clientEmail: email,
        territoryName: territory.territoryName,
        countryCode: territory.countryCode,
        tradeNeeded: conciergeTrade,
        projectBudgetEstimate: conciergeBudget.trim(),
        escrowRequired: true,
      });
      setConciergeFeedback(
        tr(
          "Request saved for {territory}. It is reviewed by hand; no match or response time is guaranteed.",
        ).replace("{territory}", territory.territoryName),
      );
      setConciergeName("");
      setConciergeEmail("");
      setConciergeBudget("");
    } catch {
      // Keep the form and what was typed, so the visitor can try again.
      setConciergeError(
        tr(
          "We could not save that request. Please check your connection and try again.",
        ),
      );
    } finally {
      setConciergeSending(false);
    }
  };

  const handleNominationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nomSending) return;
    const artisanName = nomArtisanName.trim();
    const phone = nomArtisanPhone.trim();
    const email = nomEmail.trim();
    if (!artisanName || !email || phone.replace(/[^0-9]/g, "").length < 7) {
      setNomError(
        tr(
          "Enter the contractor's name, a phone number with at least 7 digits, and your email.",
        ),
      );
      return;
    }
    setNomError(null);
    setNomSending(true);
    try {
      await nominateArtisanForEscrow({
        clientEmail: email,
        artisanName,
        artisanPhone: phone,
        artisanTrade: nomArtisanTrade,
        locationCity: nomCity.trim() || selectedTerritory.territoryName,
      });
      setNomFeedback(
        tr(
          "Nomination saved for {name}. It is reviewed by hand before anyone contacts them; no onboarding time is guaranteed.",
        ).replace("{name}", artisanName),
      );
      setNomArtisanName("");
      setNomArtisanPhone("");
      setNomEmail("");
      setNomCity("");
    } catch {
      setNomError(
        tr(
          "We could not save that nomination. Please check your connection and try again.",
        ),
      );
    } finally {
      setNomSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        eyebrow="Marketplace Economics & Trust"
        title={tr("Marketplace Seeding Planning Prototype")}
        subtitle="Solving the two-sided cold-start liquidity gap. Illustrative territory planning and local request-form prototype. Partner coverage, response times, and marketplace liquidity are not verified or guaranteed."
        image="/assets/headers/pro.jpg"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Pro Connect", path: "/pro-connect" },
          { label: "Marketplace Seeding" },
        ]}
      />

      <Container className="py-10 space-y-10">
        <div
          role="note"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-foreground"
        >
          <strong>{tr("Prototype limitation:")}</strong>{" "}
          {tr(
            "Territory figures and partner labels are planning examples, not verified network data or affiliations. Requests and nominations are saved to FRELUX for manual review; they are not passed to trade associations, artisans or escrow providers automatically. No response time or match is guaranteed.",
          )}
        </div>
        {/* Architectural Overview */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 text-sm">
              <h3 className="font-semibold text-foreground text-base">
                {tr("Operational Liquidity & Density Gating Architecture")}
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                A dual-sided construction marketplace fails if an international
                developer in an emerging territory encounters an empty artisan
                directory or zero merchant webhooks. FRELUX enforces strict
                density gating: Tier 1 hubs are planned for self-serve matching;
                Tier 2 seeded corridors for assisted concierge matching; and
                Tier 3 emerging areas for nominating the client&apos;s trusted
                local contractor. Response times shown are planning targets,
                not commitments.
              </p>
            </div>
          </div>
        </div>

        {/* Territory Matrix & Directory */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-foreground">
                {tr("Launch Territories & Liquidity Matrix")}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Planning targets by territory: density index, artisan targets
                and candidate partner bodies.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant={activeTierFilter === "all" ? "default" : "outline"}
                aria-pressed={activeTierFilter === "all"}
                size="sm"
                onClick={() => setActiveTierFilter("all")}
                className="text-xs"
              >
                {tr("All Territories")}
              </Button>
              <Button
                variant={
                  activeTierFilter === "tier_1_active" ? "default" : "outline"
                }
                aria-pressed={activeTierFilter === "tier_1_active"}
                size="sm"
                onClick={() => setActiveTierFilter("tier_1_active")}
                className="text-xs"
              >
                Tier 1: Active Hubs
              </Button>
              <Button
                variant={
                  activeTierFilter === "tier_2_seeded" ? "default" : "outline"
                }
                aria-pressed={activeTierFilter === "tier_2_seeded"}
                size="sm"
                onClick={() => setActiveTierFilter("tier_2_seeded")}
                className="text-xs"
              >
                Tier 2: Seeded Corridors
              </Button>
              <Button
                variant={
                  activeTierFilter === "tier_3_emerging" ? "default" : "outline"
                }
                aria-pressed={activeTierFilter === "tier_3_emerging"}
                size="sm"
                onClick={() => setActiveTierFilter("tier_3_emerging")}
                className="text-xs"
              >
                Tier 3: Emerging
              </Button>
            </div>
          </div>

          {filteredTerritories.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              {tr("No territories in this tier yet.")}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {filteredTerritories.map((t) => {
              const isSelected = selectedTerritory.id === t.id;
              return (
                <div
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      (e.currentTarget as HTMLElement).click();
                    }
                  }}
                  key={t.id}
                  onClick={() => setSelectedTerritory(t)}
                  className={`cursor-pointer rounded-2xl p-5 border transition-all ${
                    isSelected
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border/70 bg-card hover:border-border hover:bg-muted/30"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-bold text-foreground text-sm flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-primary" />{" "}
                        {t.territoryName}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {t.countryName}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        t.tier === "tier_1_active"
                          ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                          : t.tier === "tier_2_seeded"
                            ? "bg-blue-500/10 text-blue-600 border border-blue-500/20"
                            : "bg-amber-500/10 text-amber-600 border border-amber-500/20"
                      }`}
                    >
                      {t.tier === "tier_1_active"
                        ? "Tier 1"
                        : t.tier === "tier_2_seeded"
                          ? "Tier 2"
                          : "Tier 3"}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs border-t border-border/50 pt-3">
                    <div>
                      <div className="text-muted-foreground">
                        {tr("Density Index")}
                      </div>
                      <div className="font-bold text-foreground mt-0.5">
                        {t.densityScore} / 100
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">
                        {t.partnerVerified
                          ? tr("Verified Artisans")
                          : tr("Artisan target")}
                      </div>
                      <div className="font-bold text-foreground mt-0.5">
                        {t.verifiedArtisanCount}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 text-xs text-muted-foreground truncate">
                    {t.partnerVerified ? tr("Partner") : tr("Candidate partner")}
                    :{" "}
                    <strong className="text-foreground">
                      {t.partnerAcronym}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Territory Detailed Command Card */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-border/60">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-foreground">
                  {selectedTerritory.territoryName}
                </h3>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-muted text-muted-foreground">
                  {selectedTerritory.countryCode}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {selectedTerritory.description}
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs font-medium">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Clock className="w-4 h-4 text-primary" />
                <span>
                  {tr("{hours}h planning target, not guaranteed").replace(
                    "{hours}",
                    String(selectedTerritory.dispatchGuaranteedHours),
                  )}
                </span>
              </div>
              <div
                className={`flex items-center gap-1.5 ${
                  selectedTerritory.partnerVerified
                    ? "text-emerald-600"
                    : "text-muted-foreground"
                }`}
              >
                <Building className="w-4 h-4" />
                <span>
                  {selectedTerritory.partnerAssociation}
                  {!selectedTerritory.partnerVerified &&
                    selectedTerritory.partnerAcronym !== "—" &&
                    ` (${tr("planning example, not an affiliation")})`}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Action 1: Concierge Sourcing Request */}
            <div className="rounded-xl border border-border/80 bg-muted/20 p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-foreground text-sm">
                    {tr("Request On-Demand Concierge Sourcing")}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    For developers building in areas with specific trade
                    requirements. Illustrative response target only; no
                    concierge dispatch service is connected.
                  </p>
                </div>
              </div>

              {conciergeFeedback ? (
                <div
                  role="status"
                  className="space-y-2 p-3.5 rounded-lg bg-emerald-500/10 text-emerald-600 text-xs font-medium border border-emerald-500/20"
                >
                  <p>{conciergeFeedback}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => setConciergeFeedback(null)}
                  >
                    {tr("Send another request")}
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={handleConciergeSubmit}
                  className="space-y-3"
                  noValidate
                >
                  {conciergeError && (
                    <p
                      role="alert"
                      className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
                    >
                      {conciergeError}
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      aria-label="Your name"
                      type="text"
                      required
                      placeholder={tr("Your Name")}
                      value={conciergeName}
                      onChange={(e) => setConciergeName(e.target.value)}
                      className="text-xs rounded-md border border-input bg-card px-3 py-2"
                    />
                    <input
                      aria-label="Contact email"
                      type="email"
                      required
                      placeholder={tr("Contact Email")}
                      value={conciergeEmail}
                      onChange={(e) => setConciergeEmail(e.target.value)}
                      className="text-xs rounded-md border border-input bg-card px-3 py-2"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      aria-label="Trade category"
                      value={conciergeTrade}
                      onChange={(e) => setConciergeTrade(e.target.value)}
                      className="text-xs rounded-md border border-input bg-card px-3 py-2"
                    >
                      <option value="Structural Concrete & Rebar">
                        {tr("Structural Concrete & Rebar")}
                      </option>
                      <option value="Roof Truss & Aluminum Sheet">
                        {tr("Roof Truss & Aluminum Sheet")}
                      </option>
                      <option value="Electrical & MEP Infrastructure">
                        {tr("Electrical & MEP Infrastructure")}
                      </option>
                      <option value="Interior Screeding & Tiling">
                        {tr("Interior Screeding & Tiling")}
                      </option>
                    </select>
                    <input
                      type="text"
                      aria-label="Project budget"
                      placeholder={tr("Budget and currency (optional)")}
                      value={conciergeBudget}
                      onChange={(e) => setConciergeBudget(e.target.value)}
                      className="text-xs rounded-md border border-input bg-card px-3 py-2"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={conciergeSending}
                    className="w-full text-xs font-semibold gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />{" "}
                    {conciergeSending
                      ? tr("Saving...")
                      : tr("Send concierge request")}
                  </Button>
                </form>
              )}
            </div>

            {/* Action 2: Nominate Trusted Family Contractor */}
            <div className="rounded-xl border border-border/80 bg-muted/20 p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-foreground text-sm">
                    {tr("Nominate Family Contractor for Escrow")}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Have a trusted local contractor? Nominate them for identity
                    checks and FRELUX escrow review. Onboarding is manual and
                    not time-guaranteed.
                  </p>
                </div>
              </div>

              {nomFeedback ? (
                <div
                  role="status"
                  className="space-y-2 p-3.5 rounded-lg bg-blue-500/10 text-blue-600 text-xs font-medium border border-blue-500/20"
                >
                  <p>{nomFeedback}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => setNomFeedback(null)}
                  >
                    {tr("Nominate another contractor")}
                  </Button>
                </div>
              ) : (
                <form
                  onSubmit={handleNominationSubmit}
                  className="space-y-3"
                  noValidate
                >
                  {nomError && (
                    <p
                      role="alert"
                      className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
                    >
                      {nomError}
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      aria-label="Contractor full name"
                      type="text"
                      required
                      placeholder={tr("Contractor's Full Name")}
                      value={nomArtisanName}
                      onChange={(e) => setNomArtisanName(e.target.value)}
                      className="text-xs rounded-md border border-input bg-card px-3 py-2"
                    />
                    <input
                      aria-label="Contractor phone number"
                      type="tel"
                      required
                      placeholder={tr("Contractor's Phone Number")}
                      value={nomArtisanPhone}
                      onChange={(e) => setNomArtisanPhone(e.target.value)}
                      className="text-xs rounded-md border border-input bg-card px-3 py-2"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      aria-label="Town or city"
                      type="text"
                      placeholder={tr("Town / City")}
                      value={nomCity}
                      onChange={(e) => setNomCity(e.target.value)}
                      className="text-xs rounded-md border border-input bg-card px-3 py-2"
                    />
                    <input
                      aria-label="Your email"
                      type="email"
                      required
                      placeholder={tr("Your Email (for notification)")}
                      value={nomEmail}
                      onChange={(e) => setNomEmail(e.target.value)}
                      className="text-xs rounded-md border border-input bg-card px-3 py-2"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    disabled={nomSending}
                    className="w-full text-xs font-semibold gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />{" "}
                    {nomSending ? tr("Saving...") : tr("Submit nomination")}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
