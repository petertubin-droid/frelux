/**
 * Asks every signed-in user to accept the current Terms of Service and
 * Privacy Policy, as large platforms do after an update. The prompt can't be
 * dismissed without accepting; the user can read both documents (they open in
 * a new tab, and the legal pages themselves are never covered) or sign out.
 *
 * If the check itself fails (offline, outage) the user is not blocked.
 */
import { useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowRight, FileText, LogOut, ShieldCheck } from "lucide-react";

import { useAuth } from "@/lib/auth";
import {
  TERMS_CHANGES,
  TERMS_UPDATED_LABEL,
  TERMS_VERSION,
  checkTermsAcceptance,
  isTermsExemptPath,
  recordTermsAcceptance,
  takePendingAcceptance,
} from "@/lib/legal/terms";
import { TermsConsent } from "./TermsConsent";

export default function TermsAcceptanceGate() {
  const { user, loading, signOut } = useAuth();
  const location = useLocation();
  const [required, setRequired] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const userId = user?.id ?? null;
  const email = user?.email ?? null;

  useEffect(() => {
    if (loading || !userId) {
      setRequired(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const state = await checkTermsAcceptance(userId);
      if (cancelled) return;
      if (state === "required" && takePendingAcceptance(email)) {
        // Ticked on the sign-up form before the email was confirmed.
        const saved = await recordTermsAcceptance(userId);
        if (cancelled) return;
        setRequired(!saved.ok);
        return;
      }
      setRequired(state === "required");
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, userId, email]);

  const visible = required && !isTermsExemptPath(location.pathname);

  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [visible]);

  if (!visible || !userId) return null;

  const createdAt = user?.created_at ? Date.parse(user.created_at) : NaN;
  const isUpdate =
    Number.isFinite(createdAt) && createdAt < Date.parse(TERMS_VERSION);

  async function accept() {
    if (saving || !userId) return;
    if (!agreed) {
      setError("Tick the box to confirm you agree.");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await recordTermsAcceptance(userId);
    setSaving(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setRequired(false);
  }

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm animate-[fade-in_0.2s_ease-out] sm:items-center sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative flex max-h-[92svh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-card shadow-2xl shadow-brand-purple/20 outline-none sm:rounded-3xl"
      >
        <div className="h-1.5 w-full shrink-0 bg-gradient-to-r from-brand-purple via-indigo-500 to-teal-500" />
        <div className="overflow-y-auto px-6 pb-6 pt-7 sm:px-8 sm:pt-8">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-purple to-indigo-600 text-white shadow-lg shadow-brand-purple/30">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-purple">
                {isUpdate
                  ? `Updated ${TERMS_UPDATED_LABEL}`
                  : "Before you continue"}
              </p>
              <h2
                id={titleId}
                className="font-display text-xl font-bold leading-tight text-foreground sm:text-2xl"
              >
                {isUpdate
                  ? "We've updated our Terms"
                  : "Review and accept our Terms"}
              </h2>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            {isUpdate
              ? "To keep using FRELUX, please review and accept the updated Terms of Service and Privacy Policy. Here is what changed:"
              : "To use FRELUX, please review and accept our Terms of Service and Privacy Policy. In short:"}
          </p>

          <ul className="mt-4 space-y-2.5">
            {TERMS_CHANGES.map((item) => (
              <li
                key={item}
                className="flex gap-3 rounded-xl bg-muted/40 px-3.5 py-3 text-sm leading-relaxed text-foreground/90 dark:bg-white/5"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-purple"
                />
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {[
              { href: "/terms", label: "Terms of Service" },
              { href: "/privacy-policy", label: "Privacy Policy" },
            ].map((doc) => (
              <a
                key={doc.href}
                href={doc.href}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-brand-purple/40 hover:bg-brand-purple/5 dark:border-white/10"
              >
                <FileText
                  className="h-4 w-4 text-brand-purple"
                  aria-hidden="true"
                />
                {doc.label}
              </a>
            ))}
          </div>

          <div className="mt-5">
            <TermsConsent
              id="terms-gate-consent"
              checked={agreed}
              onChange={(value) => {
                setAgreed(value);
                if (value) setError(null);
              }}
              error={error}
            />
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
            <button
              type="button"
              onClick={accept}
              disabled={saving}
              aria-disabled={!agreed || saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-purple to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-purple/25 transition-all hover:shadow-xl disabled:opacity-60 aria-disabled:opacity-70"
            >
              {saving ? "Saving…" : "Accept and continue"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-4 text-center text-[11px] text-muted-foreground">
            Version {TERMS_VERSION}. We keep a record of when you accepted.
          </p>
        </div>
      </div>
    </div>
  );
}
