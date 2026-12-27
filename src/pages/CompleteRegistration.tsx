/**
 * Complete registration.
 *
 * The one page an account created by an OAuth provider can reach until it has
 * given FRELUX a phone number and a country (and, for a client, an identity
 * document). The router holds those accounts here; the database RPC is what
 * actually finishes the registration, so this page reports what the database
 * said rather than deciding on its own.
 */
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  CreditCard,
  MapPin,
  Phone,
} from "lucide-react";

import { useAuth } from "@/lib/auth";
import {
  TermsConsent,
  TERMS_CONSENT_REQUIRED,
} from "@/components/legal/TermsConsent";
import { recordTermsAcceptance } from "@/lib/legal/terms";
import {
  COUNTRY_OPTIONS,
  getCountryDialCode,
  getCountryFlag,
} from "@/lib/international/countries";
import { toE164 } from "@/lib/phone/msisdn";
import {
  completeRegistration,
  identityRequiredFor,
} from "@/lib/registration/completion";
import { IDENTITY_DOCUMENT_OPTIONS } from "@/lib/verification-policy";
import { DeleteAccountSection } from "@/components/profile/DeleteAccountSection";
import { classNames } from "@/lib/utils";
import { useSeo } from "@/lib/seo";

export default function CompleteRegistration() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = searchParams.get("next") || "/dashboard";

  const [countryCode, setCountryCode] = useState(profile?.country_code || "NG");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [agreed, setAgreed] = useState(false);
  const [identityType, setIdentityType] = useState("national_id");
  const [identityNumber, setIdentityNumber] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const dialCode = useMemo(
    () => getCountryDialCode(countryCode) || "234",
    [countryCode],
  );
  const isNigeria = countryCode === "NG";
  const identityRequired = identityRequiredFor(profile?.account_type);

  useSeo({
    title: "Complete your FRELUX registration",
    description:
      "Add the mobile number, country and identity document FRELUX needs before your account can be used.",
    canonicalPath: "/complete-registration",
    noIndex: true,
  });

  function validate(): boolean {
    const errors: Record<string, string> = {};
    const normalized = toE164(phone, countryCode);
    if (!phone.trim() || !normalized) {
      errors.phone = `Enter a valid mobile number for +${dialCode}.`;
    }
    if (!countryCode) {
      errors.countryCode = "Select the country you are registering from.";
    }
    const cleanIdentity = identityNumber.trim();
    if (identityRequired) {
      if (!cleanIdentity) {
        errors.identityNumber = isNigeria
          ? "A client account needs your 11-digit NIN."
          : "A client account needs a government-issued ID number.";
      } else if (
        isNigeria &&
        !/^[0-9]{11}$/.test(cleanIdentity.replace(/\D/g, ""))
      ) {
        errors.identityNumber = "A Nigerian NIN must be exactly 11 digits.";
      }
    } else if (cleanIdentity && isNigeria) {
      const digits = cleanIdentity.replace(/\D/g, "");
      if (digits.length !== 11) {
        errors.identityNumber = "A Nigerian NIN must be exactly 11 digits.";
      }
    }
    setFieldErrors(errors);
    if (!agreed) errors.terms = TERMS_CONSENT_REQUIRED;
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!validate()) return;

    const normalized = toE164(phone, countryCode);
    setSaving(true);
    const result = await completeRegistration({
      phone: normalized ? `+${normalized}` : phone.trim(),
      countryCode,
      identityType: identityNumber.trim() ? identityType : undefined,
      identityNumber: identityNumber.trim() || undefined,
    });
    setSaving(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }
    if (user) await recordTermsAcceptance(user.id);
    await refreshProfile();
    navigate(next, { replace: true });
  }

  if (loading) return null;

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:py-14">
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm dark:border-white/10">
        <div className="h-1.5 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-600" />
        <form onSubmit={handleSubmit} className="space-y-5 p-6 sm:p-8">
          <div>
            <h1 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Finish your registration
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {user?.email
                ? `${user.email} is signed in, but FRELUX needs a mobile number and a country before the account can be used.`
                : "FRELUX needs a mobile number and a country before this account can be used."}
              {identityRequired
                ? " A client account also needs an identity document."
                : " A pro worker can add an identity document later to earn the FRELUX Verified badge."}
            </p>
          </div>

          {/* Why the form exists. A person who signed in with Google has just
              handed over a name and an email; asking for a phone number, a
              country and an identity document without a reason reads as
              friction, so the reasons come before the fields. */}
          <div className="rounded-lg border border-border bg-muted/40 p-4 dark:border-white/10">
            <h2 className="text-sm font-semibold text-foreground">
              Why FRELUX asks for these
            </h2>
            <ul className="mt-2 space-y-2 text-xs leading-relaxed text-muted-foreground">
              <li>
                <strong className="text-foreground">Mobile number.</strong> It
                is how we reach you about a quote, a booking or a problem with
                your account, and how you recover the account if you lose access
                to your email. It is never shown on your profile.
              </li>
              <li>
                <strong className="text-foreground">Country.</strong> It sets
                your currency, the material and labour prices you are shown, and
                the rules that apply to your account.
              </li>
              <li>
                <strong className="text-foreground">
                  Identity document (client accounts).
                </strong>{" "}
                FRELUX arranges payments between people who have not met, so a
                client account needs a government identity on file. It is stored
                against your profile and only a masked form is ever displayed. A
                pro worker can skip it now and add it later to earn the FRELUX
                Verified badge.
              </li>
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              You can read how all of this is handled in the{" "}
              <Link
                to="/privacy-policy"
                className="text-brand-purple underline"
              >
                privacy policy
              </Link>
              .
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="complete-country"
              className="block text-sm font-medium text-foreground"
            >
              Country <span className="text-destructive">*</span>
            </label>
            <div className="relative">
              <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <select
                id="complete-country"
                value={countryCode}
                onChange={(event) => {
                  setCountryCode(event.target.value);
                  if (fieldErrors.countryCode)
                    setFieldErrors({ ...fieldErrors, countryCode: "" });
                }}
                className="w-full rounded-lg border border-border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/20"
              >
                {COUNTRY_OPTIONS.map((group) => (
                  <optgroup key={group.group} label={group.group}>
                    {group.countries.map((country) => (
                      <option key={country.code} value={country.code}>
                        {getCountryFlag(country.code)} {country.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            {fieldErrors.countryCode && (
              <p className="text-xs text-destructive">
                {fieldErrors.countryCode}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="complete-phone"
              className="block text-sm font-medium text-foreground"
            >
              Mobile number <span className="text-destructive">*</span>
            </label>
            <div className="flex gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted px-3 text-sm text-muted-foreground">
                {getCountryFlag(countryCode)} +{dialCode}
              </span>
              <div className="relative flex-1">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="complete-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    if (fieldErrors.phone)
                      setFieldErrors({ ...fieldErrors, phone: "" });
                  }}
                  placeholder="8012345678"
                  className={classNames(
                    "w-full rounded-lg border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/20",
                    fieldErrors.phone ? "border-destructive" : "border-border",
                  )}
                />
              </div>
            </div>
            {fieldErrors.phone && (
              <p className="text-xs text-destructive">{fieldErrors.phone}</p>
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-border/70 bg-muted/30 p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">
                Identity document
              </span>
              <span className="text-xs text-muted-foreground">
                {identityRequired
                  ? "Required for clients"
                  : "Optional for pro workers"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                aria-label="Identity document type"
                value={identityType}
                onChange={(event) => setIdentityType(event.target.value)}
                className="w-full rounded-lg border border-border bg-background py-2.5 px-3 text-sm text-foreground focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/20"
              >
                {IDENTITY_DOCUMENT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div className="relative">
                <CreditCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  aria-label="Identity document number"
                  type="text"
                  maxLength={24}
                  value={identityNumber}
                  onChange={(event) => {
                    setIdentityNumber(event.target.value);
                    if (fieldErrors.identityNumber)
                      setFieldErrors({ ...fieldErrors, identityNumber: "" });
                  }}
                  placeholder={isNigeria ? "11-digit NIN" : "Document number"}
                  className={classNames(
                    "w-full rounded-lg border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/20",
                    fieldErrors.identityNumber
                      ? "border-destructive"
                      : "border-border",
                  )}
                />
              </div>
            </div>
            {fieldErrors.identityNumber && (
              <p className="text-xs text-destructive">
                {fieldErrors.identityNumber}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Stored against your profile only. An administrator reviews it
              before any verification badge is shown.
            </p>
          </div>

          <TermsConsent
            checked={agreed}
            onChange={(value) => {
              setAgreed(value);
              if (value) setFieldErrors((e) => ({ ...e, terms: "" }));
            }}
            error={fieldErrors.terms}
          />

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-purple px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-purple/90 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Finish registration"}
            <ArrowRight className="h-4 w-4" />
          </button>

          <p className="text-center text-xs text-muted-foreground">
            Wrong account?{" "}
            <Link to="/login" className="text-brand-purple underline">
              Sign in with another one
            </Link>
          </p>
        </form>
      </div>

      {/* Nobody is trapped here: if the details are not something they want to
          give, the account can be deleted on the spot instead. */}
      <p className="mt-6 text-center text-sm leading-relaxed text-muted-foreground">
        Don&apos;t want to share these details? You can delete the account
        instead, and the data linked to it, right here.
      </p>
      <DeleteAccountSection />
    </div>
  );
}
