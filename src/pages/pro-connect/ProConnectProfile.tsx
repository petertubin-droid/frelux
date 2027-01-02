import ProConnectMessageModal from "@/components/pro-connect/ProConnectMessageModal";
import { sanitizeHttpUrl } from "@/lib/sanitization";
import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  MapPin,
  Award,
  ShieldCheck,
  Briefcase,
  Globe,
  MessageSquare,
  Phone,
  MessageCircle,
  Mail,
  Flag,
  Lock,
} from "lucide-react";
import {
  getProProfileBySlug,
  getProProfileServices,
  getProProfileLocations,
  getProPortfolio,
  getProReviews,
  getProPublicEmail,
  createReport,
  createReview,
} from "@/lib/pro-connect";
import type {
  DbProProfile,
  DbProService,
  DbProLocation,
  DbProPortfolioItem,
  DbProReview,
} from "@/types/pro-connect";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { toE164 } from "@/lib/phone/msisdn";
import { classNames } from "@/lib/utils";
import { useSeo } from "@/lib/seo";
import {
  isProProfileIndexable,
  proProfileSchema,
  redactContacts,
} from "@/lib/pro-connect-schema";
import { VerificationBadge } from "@/components/pro-connect/VerificationBadge";
import { getVerificationTier, verificationTierInfo } from "@/types/pro-connect";
import {
  getPublicCredentials,
  fetchProSettings as getProSettings,
} from "@/lib/pro-connect";
import type { DbProCredentialPublic, DbProSettings } from "@/types/pro-connect";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";
import AdSlot from "@/components/ui/AdSlot";
import { proConnectCountryName } from "@/pages/pro-connect/coverage";

import { useEscapeKey } from "@/lib/use-escape-key";
const availabilityConfig = {
  available: {
    label: "Available for work",
    color: "text-emerald-600 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  busy: {
    label: "Currently busy",
    color: "text-amber-600 dark:text-amber-400",
    dot: "bg-amber-500",
  },
  unavailable: {
    label: "Temporarily unavailable",
    color: "text-muted-foreground dark:text-muted-foreground",
    dot: "bg-muted-foreground/40",
  },
};

export default function ProConnectProfile() {
  const { t } = useLanguage();
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [contactError] = useState<string | null>(null);
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  // The public number comes from an RPC that only returns it when the
  // professional has published contact_phone_public, so the column itself
  // never reaches the browser.
  const [publicPhone, setPublicPhone] = useState<string | null>(null);
  // The published address, for the professional who is not online to answer a
  // platform message. Null unless they opted in (contact_email_public).
  const [publicEmail, setPublicEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<DbProProfile | null>(null);
  const [services, setServices] = useState<DbProService[]>([]);
  const [locations, setLocations] = useState<DbProLocation[]>([]);
  const [portfolio, setPortfolio] = useState<DbProPortfolioItem[]>([]);
  const [reviews, setReviews] = useState<DbProReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  useEscapeKey(() => setActiveImage(null));
  const [credentials, setCredentials] = useState<DbProCredentialPublic[]>([]);
  const [proSettings, setProSettings] = useState<DbProSettings | null>(null);

  useEffect(() => {
    if (!slug) return;
    // Switching professional must never leave the previous one on screen: the
    // state is cleared before the read starts, and a read that resolves after
    // the visitor has moved on is dropped rather than painted over the newer
    // page.
    let cancelled = false;
    setLoading(true);
    setProfile(null);
    setServices([]);
    setLocations([]);
    setPortfolio([]);
    setReviews([]);
    setCredentials([]);
    setPublicPhone(null);
    setPublicEmail(null);
    (async () => {
      const p = await getProProfileBySlug(slug);
      if (cancelled) return;
      if (!p) {
        setLoading(false);
        return;
      }
      setProfile(p);
      const [svc, loc, port, rev] = await Promise.all([
        getProProfileServices(p.id),
        getProProfileLocations(p.id),
        getProPortfolio(p.id),
        getProReviews(p.id),
      ]);
      if (cancelled) return;
      setServices(svc.map((s) => s.service).filter(Boolean) as DbProService[]);
      setLocations(
        loc.map((l) => l.location).filter(Boolean) as DbProLocation[],
      );
      setPortfolio(port);
      setReviews(rev);
      // Load public credentials and settings
      const [creds, settings] = await Promise.all([
        getPublicCredentials(p.id),
        getProSettings(),
      ]);
      if (cancelled) return;
      setCredentials(creds);
      setProSettings(settings);
      const { data: phone } = await supabase.rpc("get_pro_public_phone", {
        p_slug: slug,
      });
      setPublicPhone(typeof phone === "string" ? phone : null);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // The published e-mail is revealed to signed-in visitors only (the database
  // refuses it to signed-out callers), so scrapers without an account never
  // receive it. It is re-read when the visitor signs in or out.
  const viewerId = user?.id ?? null;
  const emailPublished = profile?.contact_email_public === true;
  useEffect(() => {
    setPublicEmail(null);
    if (!slug || !viewerId || !emailPublished) return;
    let cancelled = false;
    getProPublicEmail(slug)
      .then((value) => {
        if (!cancelled) setPublicEmail(value);
      })
      .catch(() => {
        if (!cancelled) setPublicEmail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, viewerId, emailPublished]);

  async function handleMessage() {
    if (!user) {
      navigate("/login?redirect=" + encodeURIComponent(`/pro-connect/${slug}`));
      return;
    }
    if (!profile) return;
    setMessageModalOpen(true);
  }

  const profileIndexable = isProProfileIndexable(profile, {
    services,
    locations,
  });
  const profileOgImage =
    profile?.profile_image_url && /^https?:\/\//i.test(profile.profile_image_url)
      ? profile.profile_image_url
      : undefined;

  useSeo({
    title:
      redactContacts(profile?.seo_title ?? "") ||
      (profile
        ? `${profile.business_name || profile.display_name} | FRELUX Pro Connect`
        : "Professional Profile | FRELUX Pro Connect"),
    description:
      redactContacts(profile?.seo_description ?? "") ||
      redactContacts(profile?.bio ?? "").slice(0, 160) ||
      "View this verified construction professional's trade skills, service areas, portfolio and credentials on FRELUX Pro Connect.",
    canonicalPath: profile ? `/pro-connect/${profile.slug}/` : "/pro-connect/",
    // Thin, unverified, unlisted or opted-out profiles stay out of search results.
    noIndex: profile ? !profileIndexable : false,
    ogType: "profile",
    ...(profileOgImage ? { ogImage: profileOgImage } : {}),
    // Privacy-safe ProfessionalService schema (no phone, email, NIN or street address).
    structuredData: proProfileSchema(profile, { services, locations }),
  });

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="h-96 animate-pulse rounded-xl bg-muted dark:bg-card" />
      </div>
    );
  }

  // Professionals store the number the way they dial it locally, so it is
  // normalised to an international number before it goes into a link.
  const contactNumber = toE164(publicPhone, profile?.country);

  if (!profile) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-foreground dark:text-primary-foreground">
          {t("Professional not found")}
        </h1>
        <p className="mt-2 text-muted-foreground dark:text-muted-foreground">
          {t("This profile may have been removed or is no longer available.")}
        </p>
        <Link
          to="/pro-connect/"
          className="mt-6 inline-block text-brand-purple dark:text-brand-purple-lighter"
        >
          ← Back to directory
        </Link>
      </div>
    );
  }

  const avail = availabilityConfig[profile.availability];
  const isOwner = user?.id === profile.user_id;

  return (
    <>
      <PageHeader
        backTo="/pro-connect/"
        backLabel={t("Back to directory")}
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Pro Connect"), path: "/pro-connect/" },
          { label: profile.display_name },
        ]}
        eyebrow={t("Professional")}
        title={profile.display_name}
        subtitle={profile.business_name || t("Pro Connect professional")}
      />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {/* Header card */}
        <div className="rounded-2xl border border-border bg-card p-6 dark:border-white/5 dark:bg-card">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
            {/* Avatar */}
            <div className="relative shrink-0">
              {profile.profile_image_url ? (
                <img
                  src={profile.profile_image_url}
                  alt={profile.display_name}
                  className="h-24 w-24 rounded-2xl object-cover ring-2 ring-border/50 dark:ring-white/10"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/10 to-primary-light/10 text-3xl font-semibold text-brand-purple dark:text-brand-purple-lighter">
                  {profile.display_name.charAt(0).toUpperCase()}
                </div>
              )}
              {getVerificationTier(profile) > 0 && (
                <div className="absolute -bottom-2 -right-2 rounded-full bg-card p-1 dark:bg-card">
                  {verificationTierInfo[getVerificationTier(profile)].icon ===
                    "shield" && (
                    <ShieldCheck
                      aria-hidden="true"
                      className="h-6 w-6 text-blue-500"
                    />
                  )}
                  {verificationTierInfo[getVerificationTier(profile)].icon ===
                    "award" && (
                    <Award
                      aria-hidden="true"
                      className="h-6 w-6 fill-amber-400 text-amber-400"
                    />
                  )}
                  {verificationTierInfo[getVerificationTier(profile)].icon ===
                    "check" && (
                    <ShieldCheck
                      aria-hidden="true"
                      className="h-6 w-6 text-emerald-500"
                    />
                  )}
                </div>
              )}
            </div>

            {/* Info */}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="mt-2">
                    <VerificationBadge profile={profile} size="md" />
                  </div>
                </div>
                {!isOwner && (
                  <Button
                    variant="ghost"
                    onClick={() => setShowReportModal(true)}
                    className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-muted-foreground dark:hover:bg-white/5"
                    title={t("Report this profile")}
                  >
                    <Flag className="h-5 w-5" />
                  </Button>
                )}
              </div>

              {/* Meta */}
              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
                {profile.rating_count > 0 && (
                  <div className="flex items-center gap-1">
                    <Award className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span className="font-medium text-card-foreground dark:text-muted-foreground/60">
                      {profile.rating_avg.toFixed(1)}
                    </span>
                    <span className="text-muted-foreground">
                      ({profile.rating_count} reviews)
                    </span>
                  </div>
                )}
                <div
                  className={classNames(
                    "flex items-center gap-1.5",
                    avail.color,
                  )}
                >
                  <span
                    className={classNames("h-2 w-2 rounded-full", avail.dot)}
                  />
                  <span className="font-medium">{avail.label}</span>
                </div>
                {profile.years_experience && (
                  <div className="flex items-center gap-1.5 text-muted-foreground dark:text-muted-foreground">
                    <Briefcase className="h-4 w-4" />
                    <span>{profile.years_experience} years experience</span>
                  </div>
                )}
                {(() => {
                  const safeWebsite = profile.website_url
                    ? sanitizeHttpUrl(profile.website_url)
                    : null;
                  if (!safeWebsite) return null;
                  return (
                    <a
                      href={safeWebsite}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-brand-purple dark:text-brand-purple-lighter"
                    >
                      <Globe aria-hidden="true" className="h-4 w-4" />
                      <span>{t("Website")}</span>
                    </a>
                  );
                })()}
              </div>

              {/* Location */}
              {(locations.length > 0 ||
                profile.service_area_text ||
                profile.country) && (
                <div className="mt-3 flex flex-wrap items-start gap-2 text-sm text-muted-foreground dark:text-muted-foreground">
                  <MapPin
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {profile.service_area_text && (
                      <span className="rounded-md bg-muted px-2 py-0.5 text-xs dark:bg-white/5">
                        {profile.service_area_text}
                      </span>
                    )}
                    {profile.country && (
                      <span className="rounded-md bg-muted px-2 py-0.5 text-xs dark:bg-white/5">
                        {proConnectCountryName(profile.country)}
                      </span>
                    )}
                    {locations.slice(0, 5).map((l, i) => (
                      <span
                        key={i}
                        className="rounded-md bg-muted px-2 py-0.5 text-xs dark:bg-white/5"
                      >
                        {[l.area, l.city, l.state].filter(Boolean).join(", ")}
                      </span>
                    ))}
                    {locations.length > 5 && (
                      <span className="text-xs text-muted-foreground">
                        +{locations.length - 5} more
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* CTA */}
              {!isOwner && (
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Button
                    variant="default"
                    onClick={handleMessage}
                    className="inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold transition-colors hover:bg-primary/90"
                  >
                    <MessageSquare className="h-4 w-4" />
                    {t("Message this professional")}
                  </Button>
                  {!isOwner && publicEmail && (
                    <a
                      href={`mailto:${publicEmail}?subject=${encodeURIComponent(
                        `Job enquiry from FRELUX Pro Connect`,
                      )}&body=${encodeURIComponent(
                        `Hello ${profile.display_name},\n\nI found you on FRELUX Pro Connect and would like to discuss a job.\n\n`,
                      )}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-border px-5 py-3 text-sm font-semibold transition-colors hover:bg-muted"
                      title={t("Reaches them even when they are offline")}
                    >
                      <Mail className="h-4 w-4" />
                      {t("Email")}
                    </a>
                  )}
                  {!user &&
                    (profile.contact_email_public ||
                      profile.contact_phone_public) && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          navigate(
                            "/login?redirect=" +
                              encodeURIComponent(`/pro-connect/${slug}`),
                          )
                        }
                        className="inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold"
                      >
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        {t("Sign in to see contact details")}
                      </Button>
                    )}
                  {contactNumber && (
                    <>
                      <a
                        href={`https://wa.me/${contactNumber}?text=${encodeURIComponent(
                          `Hello ${profile.display_name}, I found you on FRELUX Pro Connect and would like to discuss a job.`,
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-4 w-4" />
                        {t("WhatsApp")}
                      </a>
                      <a
                        href={`tel:${contactNumber}`}
                        className="inline-flex items-center gap-2 rounded-lg border border-border px-5 py-3 text-sm font-semibold transition-colors hover:bg-muted"
                      >
                        <Phone className="h-4 w-4" />
                        {t("Call")}
                      </a>
                    </>
                  )}
                </div>
              )}
              {contactError && (
                <p className="mt-3 text-sm text-rose-600 dark:text-rose-400">
                  {contactError}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Verification & Trust */}
        {getVerificationTier(profile) > 0 && (
          <section className="mt-6 rounded-2xl border border-border bg-card p-6 dark:border-white/5 dark:bg-card">
            <h2 className="mb-4 text-lg font-semibold text-foreground dark:text-primary-foreground">
              {t("Verification")}
            </h2>
            <div className="flex flex-wrap items-start gap-4">
              {profile.contact_verified_at && (
                <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 dark:bg-emerald-500/10">
                  <ShieldCheck
                    aria-hidden="true"
                    className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                  />
                  <div>
                    <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                      {t("Contact Verified")}
                    </p>
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                      {t("Email & phone confirmed")}
                    </p>
                  </div>
                </div>
              )}
              {profile.identity_verified_at && (
                <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 dark:bg-blue-500/10">
                  <ShieldCheck
                    aria-hidden="true"
                    className="h-4 w-4 text-blue-600 dark:text-blue-400"
                  />
                  <div>
                    <p className="text-sm font-medium text-blue-700 dark:text-blue-400">
                      {t("FRELUX Verified")}
                    </p>
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                      {t("Identity & profile reviewed")}
                    </p>
                  </div>
                </div>
              )}
              {profile.pro_level && (
                <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 dark:bg-amber-500/10">
                  <Award className="h-4 w-4 fill-amber-400 text-amber-600 dark:text-amber-400" />
                  <div>
                    <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                      {t("FRELUX Pro")}
                    </p>
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                      {t("Top-rated professional")}
                    </p>
                  </div>
                </div>
              )}
            </div>
            {proSettings?.verification_disclaimer && (
              <p className="mt-4 text-xs text-muted-foreground dark:text-muted-foreground italic">
                {proSettings.verification_disclaimer}
              </p>
            )}
          </section>
        )}

        {/* Credentials (regulated professions) */}
        {credentials.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-3 text-lg font-semibold text-foreground dark:text-primary-foreground">
              {t("Professional Credentials")}
            </h2>
            <div className="space-y-2">
              {credentials.map((cred) => (
                <div
                  key={cred.id}
                  className="rounded-xl border border-border bg-card px-4 py-3 dark:border-white/5 dark:bg-card"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-foreground dark:text-primary-foreground">
                        {cred.credential_type}
                      </p>
                      <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                        {cred.professional_body}
                        {cred.country_code ? ` · ${cred.country_code}` : ""}
                        {cred.subnational_scope
                          ? ` · ${cred.subnational_scope}`
                          : ""}
                      </p>
                    </div>
                    {cred.public_verification_label === "registry_verified" && (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                        <ShieldCheck
                          aria-hidden="true"
                          className="h-3.5 w-3.5"
                        />
                        {t("Registry verified")}
                      </span>
                    )}
                    {cred.public_verification_label === "document_reviewed" && (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                        <ShieldCheck
                          aria-hidden="true"
                          className="h-3.5 w-3.5"
                        />
                        {t("Document reviewed")}
                      </span>
                    )}
                  </div>
                  {cred.verification_checked_at && (
                    <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">
                      Last checked{" "}
                      {new Date(
                        cred.verification_checked_at,
                      ).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* About */}
        {profile.bio && (
          <section className="mt-8">
            <h2 className="mb-3 text-lg font-semibold text-foreground dark:text-primary-foreground">
              {t("About")}
            </h2>
            <p className="whitespace-pre-line text-muted-foreground dark:text-muted-foreground/80">
              {profile.bio}
            </p>
          </section>
        )}

        {/* Services */}
        {services.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-lg font-semibold text-foreground dark:text-primary-foreground">
              {t("Services")}
            </h2>
            <div className="flex flex-wrap gap-2">
              {services.map((s) => (
                <span
                  key={s.id}
                  className="rounded-lg border border-border bg-card px-4 py-2 text-sm text-card-foreground dark:border-white/10 dark:bg-card dark:text-muted-foreground/60"
                >
                  {s.name}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Portfolio */}
        {portfolio.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-4 text-lg font-semibold text-foreground dark:text-primary-foreground">
              {t("Portfolio")}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {portfolio.map((item) =>
                item.image_urls.map((url, i) => (
                  <Button
                    variant="ghost"
                    key={item.id + "-" + i}
                    onClick={() => setActiveImage(url)}
                    className="group relative aspect-square overflow-hidden rounded-xl border border-border dark:border-white/5"
                  >
                    <img
                      src={url}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform group-hover:scale-105" decoding="async" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                      <p className="absolute bottom-2 left-2 right-2 text-left text-xs font-medium text-primary-foreground">
                        {item.title}
                      </p>
                    </div>
                  </Button>
                )),
              )}
            </div>
          </section>
        )}

        {/* Reviews */}
        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground dark:text-primary-foreground">
              Reviews {profile.rating_count > 0 && `(${profile.rating_count})`}
            </h2>
            {user && !isOwner && (
              <Button
                variant="ghost"
                onClick={() => setShowReviewModal(true)}
                className="text-sm font-medium text-brand-purple dark:text-brand-purple-lighter"
              >
                {t("Write a review")}
              </Button>
            )}
          </div>

          {reviews.length === 0 ? (
            <p className="rounded-xl border border-border bg-card py-8 text-center text-muted-foreground dark:border-white/5 dark:bg-card dark:text-muted-foreground">
              {t("No reviews yet. Be the first to review this professional.")}
            </p>
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => (
                <div
                  key={review.id}
                  className="rounded-xl border border-border bg-card p-5 dark:border-white/5 dark:bg-card"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Award
                          key={s}
                          className={classNames(
                            "h-4 w-4",
                            s <= review.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-muted-foreground/60 dark:text-card-foreground",
                          )}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(review.created_at).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    {review.is_verified_review && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                        <ShieldCheck aria-hidden="true" className="h-3 w-3" />
                        {t("Verified Project Review")}
                      </span>
                    )}
                  </div>
                  {review.review_text && (
                    <p className="mt-3 text-sm text-muted-foreground dark:text-muted-foreground/80">
                      {review.review_text}
                    </p>
                  )}
                  {review.professional_response && (
                    <div className="mt-4 rounded-lg bg-muted/50 p-4 dark:bg-white/5">
                      <p className="mb-1 text-xs font-medium text-muted-foreground dark:text-muted-foreground">
                        Professional's response:
                      </p>
                      <p className="text-sm text-muted-foreground dark:text-muted-foreground/80">
                        {review.professional_response}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Image lightbox */}
        {activeImage && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
            onClick={() => setActiveImage(null)}
            role="presentation"
          >
            <img
              src={activeImage}
              alt={t("Portfolio image")}
              className="max-h-full max-w-full rounded-lg object-contain"
              loading="lazy"
              decoding="async"
            />
          </div>
        )}

        {/* Report modal */}
        {showReportModal && profile && (
          <ReportModal
            targetType="profile"
            targetId={profile.id}
            onClose={() => setShowReportModal(false)}
          />
        )}

        {/* Review modal */}
        {showReviewModal && profile && (
          <ReviewModal
            professionalId={profile.id}
            onClose={() => setShowReviewModal(false)}
            onSubmitted={() => {
              setShowReviewModal(false);
              // Refresh reviews
              (async () => {
                const rev = await getProReviews(profile.id);
                setReviews(rev);
              })();
            }}
          />
        )}
        {/* Pro Connect Quick Message Modal */}
        <ProConnectMessageModal
          isOpen={messageModalOpen}
          onClose={() => setMessageModalOpen(false)}
          profile={profile}
        />
        <AdSlot slotKey="market_mid" className="mt-8" />
      </div>
    </>
  );
}

// -- Report Modal --
function ReportModal({
  targetType,
  targetId,
  onClose,
}: {
  targetType: "profile" | "review" | "message" | "portfolio";
  targetId: string;
  onClose: () => void;
}) {
  useEscapeKey(onClose);
  const { t } = useLanguage();
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const reportReasons = [
    "Fake or misleading profile",
    "Inappropriate content",
    "Scam or fraud",
    "Spam",
    "Harassment",
    "Other",
  ];

  async function handleSubmit() {
    setSubmitting(true);
    await createReport({
      report_type: targetType,
      target_id: targetId,
      reason,
      description: description || undefined,
    });
    setSubmitting(false);
    setSubmitted(true);
    setTimeout(onClose, 2000);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-card p-6 dark:bg-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {submitted ? (
          <div className="text-center py-8">
            <p className="text-card-foreground dark:text-muted-foreground/60">
              {t("Report submitted. Our team will review it.")}
            </p>
          </div>
        ) : (
          <>
            <h3 className="mb-4 text-lg font-semibold text-foreground dark:text-primary-foreground">
              {t("Report this profile")}
            </h3>
            <div className="space-y-3">
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background"
              >
                <option value="">{t("Select a reason")}</option>
                {reportReasons.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("Additional details (optional)")}
                rows={3}
                className="w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background"
              />
            </div>
            <div className="mt-6 flex gap-3">
              <Button
                variant="ghost"
                onClick={onClose}
                className="flex-1 rounded-lg border border-border py-2.5 text-sm font-medium text-muted-foreground dark:border-white/10 dark:text-muted-foreground/80"
              >
                {t("Cancel")}
              </Button>
              <Button
                variant="ghost"
                onClick={handleSubmit}
                disabled={!reason || submitting}
                className="flex-1 rounded-lg bg-red-500 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit report"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// -- Review Modal --
function ReviewModal({
  professionalId,
  onClose,
  onSubmitted,
}: {
  professionalId: string;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  useEscapeKey(onClose);
  const { t } = useLanguage();
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    setSubmitting(true);
    setError("");
    const ok = await createReview(
      professionalId,
      rating,
      reviewText || undefined,
    );
    if (ok) {
      onSubmitted();
    } else {
      setError(
        "Unable to submit review. You may have already reviewed this professional.",
      );
    }
    setSubmitting(false);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-card p-6 dark:bg-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <h3 className="mb-4 text-lg font-semibold text-foreground dark:text-primary-foreground">
          {t("Write a review")}
        </h3>
        <div className="space-y-4">
          <div>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <Button
                  variant="ghost"
                  key={s}
                  onClick={() => setRating(s)}
                  className="p-1"
                >
                  <Award
                    className={classNames(
                      "h-7 w-7 transition-colors",
                      s <= rating
                        ? "fill-amber-400 text-amber-400"
                        : "text-muted-foreground/80 dark:text-muted-foreground",
                    )}
                  />
                </Button>
              ))}
            </div>
          </div>
          <textarea
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder={t(
              "Share your experience working with this professional...",
            )}
            rows={4}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background"
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>
        <div className="mt-6 flex gap-3">
          <Button
            variant="ghost"
            onClick={onClose}
            className="flex-1 rounded-lg border border-border py-2.5 text-sm font-medium text-muted-foreground dark:border-white/10 dark:text-muted-foreground/80"
          >
            {t("Cancel")}
          </Button>
          <Button
            variant="default"
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-1 rounded-lg py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit review"}
          </Button>
        </div>
      </div>

    </div>
  );
}
